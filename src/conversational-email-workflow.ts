import type { OrchestratorResult } from "./orchestrator";
import type { EmailTransport } from "./email-types";

import {
  createEmailDraft,
  getEmailDraft,
  sendApprovedEmail,
} from "./email-draft-manager";

import {
  processEmailApproval,
} from "./email-approval-controller";

export interface ConversationalEmailDependencies {
  orchestrate: (
    query: string,
    ownerId: string
  ) => Promise<OrchestratorResult>;

  isRecipientAllowed: (
    ownerId: string,
    recipient: string
  ) => boolean;

  createTransport: () => EmailTransport;

  deliveryMode: "simulated" | "live";
}

export interface ConversationalEmailResponse {
  success: boolean;
  route: string;
  reply: string;
}

const MAX_PREVIEW_BYTES = 3500;

const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const APPROVAL_PATTERN = new RegExp(
  `^(APPROVE|REJECT) (${UUID_PATTERN}) ([0-9a-f]{64})$`
);

function response(
  success: boolean,
  route: string,
  reply: string
): ConversationalEmailResponse {
  return { success, route, reply };
}

export async function handleConversationalEmail(
  message: string,
  ownerId: string,
  dependencies: ConversationalEmailDependencies
): Promise<ConversationalEmailResponse | null> {

  const query = message.trim();

  // Handle explicit approval commands before AI routing.
  if (/^(?:approve|reject)\b/i.test(query)) {
    const command = query.match(APPROVAL_PATTERN);

    if (!command) {
      return response(
        false,
        "email-invalid-confirmation",
        "Please use the exact approval or rejection command shown in the email draft."
      );
    }

    const [, action, draftId, reviewedHash] = command;

    try {
      const draft = getEmailDraft(draftId, ownerId);

      if (
        draft.status !== "pending_approval" ||
        draft.contentHash !== reviewedHash
      ) {
        return response(
          false,
          "email-approval-rejected",
          "This draft is no longer eligible for approval, or its content verification failed."
        );
      }

      // Restrict this interface to conversational market reports.
      if (
        draft.origin !== "conversational-email" ||
        draft.workflow !== "market-report" ||
        (draft.deliveryMode !== "simulated" &&
          draft.deliveryMode !== "live")
      ) {
        return response(
          false,
          "email-workflow-not-authorized",
          "This draft is not eligible for conversational email approval."
        );
      }

      if (action === "REJECT") {
        processEmailApproval({
          draftId,
          ownerId,
          reviewedContentHash: reviewedHash,
          confirmation: `REJECT ${draftId}`,
          decision: "reject",
        });

        return response(
          true,
          "email-cancelled",
          "Email draft cancelled. No email has been sent."
        );
      }

      // Never approve a draft under a different delivery mode.
      if (draft.deliveryMode !== dependencies.deliveryMode) {
        return response(
          false,
          "email-delivery-mode-mismatch",
          "The delivery mode has changed. Cancel this draft and create a new one."
        );
      }

      // Recheck authorization immediately before approval.
      if (!dependencies.isRecipientAllowed(ownerId, draft.to)) {
        return response(
          false,
          "email-recipient-not-authorized",
          "This email recipient is not authorized."
        );
      }

      let transport: EmailTransport;

      try {
        transport = dependencies.createTransport();

        if (!transport || typeof transport.sendMail !== "function") {
          throw new Error("Invalid transport.");
        }

        if (transport.deliveryMode !== draft.deliveryMode) {
          throw new Error("Transport delivery mode mismatch.");
        }
      } catch {
        return response(
          false,
          "email-transport-unavailable",
          "Email delivery is unavailable. Your draft remains pending."
        );
      }

      processEmailApproval({
        draftId,
        ownerId,
        reviewedContentHash: reviewedHash,
        confirmation: `APPROVE ${draftId}`,
        decision: "approve",
      });

      const delivery = await sendApprovedEmail(
        draftId,
        ownerId,
        transport
      );

      if (!delivery.success) {
        return response(
          false,
          "email-delivery-failed",
          "Email delivery could not be confirmed. Manual review is required."
        );
      }

      return response(
        true,
        draft.deliveryMode === "simulated"
          ? "email-simulated"
          : "email-sent",
        draft.deliveryMode === "simulated"
          ? "SIMULATED EMAIL DELIVERY\nApproval verified. No actual email was sent."
          : `EMAIL DELIVERY CONFIRMATION\nRecipient: ${draft.to}\nApproved email accepted by transport.`
      );

    } catch {
      return response(
        false,
        "email-approval-rejected",
        "The email approval request could not be completed."
      );
    }
  }

  // Preserve ordinary conversational requests.
  const isDraftRequest =
    /^(?:draft|write|compose|prepare|create)\b/i.test(query) &&
    /\b(?:email|e-mail)\b/i.test(query);

  if (!isDraftRequest || !query.includes("@")) {
    return null;
  }

  // Require one explicit recipient at the end of the request.
  const recipientMatch = query.match(
    /^(.+)\s+to\s+([A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)$/i
  );

  if (!recipientMatch || /[\r\n]/.test(query)) {
    return response(
      false,
      "email-invalid-recipient",
      "Please specify one email recipient at the end of your request."
    );
  }

  const [, draftQuery, recipient] = recipientMatch;

  if (draftQuery.includes("@") || recipient.length > 254) {
    return response(
      false,
      "email-invalid-recipient",
      "Only one valid email recipient is supported."
    );
  }

  if (!dependencies.isRecipientAllowed(ownerId, recipient)) {
    return response(
      false,
      "email-recipient-not-authorized",
      "This email recipient is not authorized."
    );
  }

  // Initial capstone scope: managed market report emails.
  if (!/\bmarket\b/i.test(draftQuery)) {
    return response(
      false,
      "email-workflow-unsupported",
      "Managed delivery currently supports market report emails. Other email requests remain draft-only."
    );
  }

  try {
    const result = await dependencies.orchestrate(
      draftQuery,
      ownerId
    );

    const emailResult = result.results.find(
      item =>
        item.agent === "email" &&
        item.route === "email-draft"
    );

    const data = emailResult?.data as {
      subject?: unknown;
      body?: unknown;
    } | undefined;

    if (
      result.intent !== "email" ||
      result.results.length !== 1 ||
      typeof data?.subject !== "string" ||
      typeof data?.body !== "string" ||
      !data.subject.trim() ||
      !data.body.trim()
    ) {
      return response(
        false,
        "email-draft-unavailable",
        "A complete market report email could not be generated. No managed draft was created."
      );
    }

    // Reject oversized previews rather than truncate reviewed content.
    if (
      Buffer.byteLength(
        recipient + data.subject + data.body,
        "utf8"
      ) > MAX_PREVIEW_BYTES - 700
    ) {
      return response(
        false,
        "email-preview-too-large",
        "The report is too long for complete review. Please request a shorter reporting period."
      );
    }

    const draft = createEmailDraft({
      ownerId,
      to: recipient,
      subject: data.subject,
      body: data.body,
      workflow: "market-report",
      origin: "conversational-email",
      deliveryMode: dependencies.deliveryMode,
    });

    return response(
      true,
      "email-pending-approval",
      [
        "EMAIL DRAFT - PENDING APPROVAL",
        draft.deliveryMode === "simulated"
          ? "Delivery mode: SIMULATED - No actual email will be sent."
          : "Delivery mode: LIVE - Approval will initiate actual email delivery.",
        "",
        `To: ${draft.to}`,
        `Subject: ${draft.subject}`,
        "",
        "BEGIN EMAIL BODY",
        draft.body,
        "END EMAIL BODY",
        "",
        `Draft ID: ${draft.id}`,
        "Expires in 30 minutes.",
        "",
        "To approve, copy this exact command:",
        `APPROVE ${draft.id} ${draft.contentHash}`,
        "",
        "To reject, copy this exact command:",
        `REJECT ${draft.id} ${draft.contentHash}`,
        "",
        "No email has been sent.",
      ].join("\n")
    );

  } catch {
    return response(
      false,
      "email-draft-error",
      "The managed email draft could not be created."
    );
  }
}
