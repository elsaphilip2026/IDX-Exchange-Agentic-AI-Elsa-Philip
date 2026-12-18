import { createEmailRuntimeDependencies } from "./email-runtime-config";
import { orchestrate } from "./orchestrator";
import type { OrchestratorResult } from "./orchestrator";
import { getWhatsAppSessionId } from "./whatsapp-session-manager";
import { formatForWhatsApp } from "./whatsapp-formatter";

import { handleConversationalEmail, type ConversationalEmailDependencies } from "./conversational-email-workflow";
export interface WhatsAppResponse {
  success: boolean;
  reply: string;
  route: string;
  intent?: OrchestratorResult["intent"];
  agents?: OrchestratorResult["agents"];
  executionTimeMs: number;
}

export interface WhatsAppHandlerDependencies {
  orchestrate: typeof orchestrate;
  formatResponse: typeof formatForWhatsApp;
  sendTypingIndicator?: (userId: string) => Promise<void>;
  emailWorkflow?: Omit<ConversationalEmailDependencies, "orchestrate">;
}

function resolveDefaultDependencies(): WhatsAppHandlerDependencies {
  const dependencies: WhatsAppHandlerDependencies = {
    orchestrate,
    formatResponse: formatForWhatsApp,
  };

  try {
    dependencies.emailWorkflow =
      createEmailRuntimeDependencies();
  } catch {
    console.warn("Managed email configuration unavailable.");
  }

  return dependencies;
}

// Serialize messages belonging to the same conversation.
const pendingMessages = new Map<string, Promise<void>>();

export async function onWhatsAppMessage(
  message: string,
  userId: string,
  dependencies?: WhatsAppHandlerDependencies
): Promise<WhatsAppResponse> {
  const startTime = Date.now();

  const failure = (
    route: string,
    reply: string
  ): WhatsAppResponse => ({
    success: false,
    reply,
    route,
    executionTimeMs: Date.now() - startTime,
  });

  // Validate incoming message.
  if (typeof message !== "string" || !message.trim()) {
    return failure(
      "invalid-message",
      "Please enter a real estate question or property search."
    );
  }

  // Validate and resolve the sender's session.
  let sessionId: string;

  try {
    sessionId = getWhatsAppSessionId(userId);
  } catch {
    return failure(
      "invalid-sender",
      "I couldn't identify your WhatsApp session."
    );
  }

  // Wait for earlier messages from this sender.
  const previous =
    pendingMessages.get(sessionId) ?? Promise.resolve();

  let release!: () => void;

  const current = new Promise<void>((resolve) => {
    release = resolve;
  });

  pendingMessages.set(sessionId, current);

  try {
    await previous;

    // Resolve runtime authorization when processing begins.
    dependencies = dependencies ?? resolveDefaultDependencies();

    // Optional typing indicator.
    // A typing failure must not prevent a response.
    if (dependencies.sendTypingIndicator) {
      try {
        await dependencies.sendTypingIndicator(userId);
      } catch {
        console.warn("WhatsApp typing indicator unavailable.");
      }
    }

    // Handle managed email requests before normal orchestration.
    if (
      !dependencies.emailWorkflow &&
      /^(?:approve|reject)\b/i.test(message.trim())
    ) {
      return {
        success: false,
        route: "email-workflow-unavailable",
        reply: "Managed email approval is currently unavailable. No email has been sent by this request.",
        intent: "email",
        agents: ["email"],
        executionTimeMs: Date.now() - startTime,
      };
    }

    if (dependencies.emailWorkflow) {
      const emailResult = await handleConversationalEmail(
        message.trim(),
        sessionId,
        {
          ...dependencies.emailWorkflow,
          orchestrate: dependencies.orchestrate,
        }
      );

      if (emailResult) {
        return {
          ...emailResult,
          intent: "email",
          agents: ["email"],
          executionTimeMs: Date.now() - startTime,
        };
      }
    }

    // Execute the existing multi-agent orchestrator.
    const result = await dependencies.orchestrate(
      message.trim(),
      sessionId
    );

    // Format the response for WhatsApp.
    const reply = dependencies.formatResponse(result);

    const allAgentsFailed =
      result.results.length > 0 &&
      result.results.every(
        (item) =>
          item.route === "agent-error" ||
          item.route === "dependency-skipped"
      );

    return {
      success: !allAgentsFailed,
      reply,
      route: result.route,
      intent: result.intent,
      agents: result.agents,
      executionTimeMs: Date.now() - startTime,
    };

  } catch {
    console.error("WhatsApp orchestration failed.");

    return failure(
      "whatsapp-error",
      "Sorry, I hit an issue. Please try again."
    );

  } finally {
    release();

    if (pendingMessages.get(sessionId) === current) {
      pendingMessages.delete(sessionId);
    }
  }
}
