export interface BridgeEvent {
  content: string;
  channel?: string;
  sessionKey?: string;
  senderId?: string;
  messageId?: string;
  isGroup?: boolean;
}

export interface BridgeContext {
  channelId?: string;
  accountId?: string;
  sessionKey?: string;
  senderId?: string;
  conversationId?: string;
}

export interface BridgeResult {
  handled: boolean;
  text?: string;
}

export interface BridgeDependencies {
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const TARGET_AGENT = "idx-exchange-ai-elsa";

const API_URL =
  "http://127.0.0.1:3000/api/whatsapp";

const ERROR_REPLY =
  "Sorry, I hit an issue. Please try again.";

function normalizeSender(
  senderId: string
): string | null {
  const normalized = senderId
    .trim()
    .replace(/^whatsapp:/i, "")
    .replace(/@(?:s\.whatsapp\.net|c\.us)$/i, "")
    .replace(/[\s()+-]/g, "");

  return /^[1-9]\d{6,14}$/.test(normalized)
    ? normalized
    : null;
}

function isTargetSession(
  sessionKey: string
): boolean {
  return sessionKey
    .toLowerCase()
    .startsWith(`agent:${TARGET_AGENT}:`);
}

export async function handleBeforeDispatch(
  event: BridgeEvent,
  context: BridgeContext,
  dependencies: BridgeDependencies = {}
): Promise<BridgeResult> {

  // Only intercept WhatsApp conversations.
  if (
    event.channel !== "whatsapp" ||
    context.channelId !== "whatsapp"
  ) {
    return { handled: false };
  }

  // Restrict interception to the IDX Exchange agent.
  const sessionKey = context.sessionKey;

  if (
    !sessionKey ||
    !isTargetSession(sessionKey) ||
    (event.sessionKey &&
      event.sessionKey !== sessionKey)
  ) {
    return { handled: false };
  }

  // Require explicit direct-message metadata.
  if (event.isGroup !== false) {
    return { handled: true };
  }

  // Use host-provided sender metadata.
  const sender = normalizeSender(
    context.senderId ?? ""
  );

  const eventSender = normalizeSender(
    event.senderId ?? ""
  );

  if (
    !sender ||
    !eventSender ||
    sender !== eventSender
  ) {
    return {
      handled: true,
      text: "I couldn't verify your WhatsApp session."
    };
  }

  // Use original message content, not the agent prompt.
  const message =
    typeof event.content === "string"
      ? event.content.trim()
      : "";

  if (!message || message.length > 8000) {
    return {
      handled: true,
      text: "Please provide a valid real estate question."
    };
  }

  const token =
    dependencies.token ??
    process.env.IDX_WHATSAPP_API_TOKEN;

  if (!token || token.length < 32) {
    return {
      handled: true,
      text: "The real estate assistant is temporarily unavailable."
    };
  }

  const fetchImpl =
    dependencies.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        message,
        userId: sender,
        channel: "whatsapp",
        chatType: "direct"
      }),
      redirect: "error",
      signal: AbortSignal.timeout(
        dependencies.timeoutMs ?? 150000
      )
    });

    if (response.status === 403) {
      return {
        handled: true,
        text: "This sender is not authorized."
      };
    }

    if (!response.ok) {
      return {
        handled: true,
        text: ERROR_REPLY
      };
    }

    const result = await response.json() as {
      success?: boolean;
      reply?: string;
    };

    if (
      typeof result.reply !== "string" ||
      !result.reply.trim()
    ) {
      return {
        handled: true,
        text: ERROR_REPLY
      };
    }

    return {
      handled: true,
      text: result.reply
    };

  } catch {
    // Do not log credentials or private message content.
    return {
      handled: true,
      text: ERROR_REPLY
    };
  }
}
