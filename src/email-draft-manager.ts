import { isEmailAcceptanceConfirmed } from "./email-delivery-validator";
import { createHash, randomUUID } from "node:crypto";

import type {
  CreateEmailDraftInput,
  EmailDraft,
  EmailDraftStatus,
  EmailDeliveryResult,
  EmailTransport,
} from "./email-types";

const DEFAULT_TTL_MS = 30 * 60 * 1000;
const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 50000;
const MAX_DRAFTS = 1000;
const RETENTION_MS = 24 * 60 * 60 * 1000;

const VALID_WORKFLOWS = new Set([
  "property-summary",
  "property-comparison",
  "market-report",
  "listing-alert",
  "recommendation-digest",
]);

const drafts = new Map<string, EmailDraft>();

function validateRecipient(to: string): string {
  if (typeof to !== "string") {
    throw new Error("Invalid email recipient.");
  }
  const recipient = to.trim();

  if (
    recipient.length > 254 ||
    /[\r\n]/.test(to) ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(recipient)
  ) {
    throw new Error("A valid single recipient is required.");
  }

  return recipient;
}

function validateSubject(subject: string): string {
  if (typeof subject !== "string") {
    throw new Error("Invalid email subject.");
  }
  const value = subject.trim();

  if (
    !value ||
    value.length > MAX_SUBJECT_LENGTH ||
    /[\r\n]/.test(subject)
  ) {
    throw new Error("Invalid email subject.");
  }

  return value;
}

function validateBody(body: string): string {
  if (typeof body !== "string") {
    throw new Error("Invalid email body.");
  }
  const value = body.trim();

  if (!value || value.length > MAX_BODY_LENGTH) {
    throw new Error("Invalid email body.");
  }

  return value;
}

function calculateContentHash(
  to: string,
  subject: string,
  body: string,
  metadata?: Pick<EmailDraft, "origin" | "deliveryMode" | "workflow">
): string {
  const payload = metadata?.origin
    ? [to, subject, body, metadata.workflow,
        metadata.origin, metadata.deliveryMode]
    : [to, subject, body];

  return createHash("sha256")
    .update(JSON.stringify(payload))
    .digest("hex");
}

function validateOwner(ownerId: string): string {
  if (
    typeof ownerId !== "string" ||
    !ownerId.trim() ||
    ownerId.length > 256
  ) {
    throw new Error("Invalid draft owner.");
  }

  return ownerId;
}

function refreshExpiration(draft: EmailDraft): EmailDraft {
  if (
    (draft.status === "pending_approval" ||
      draft.status === "approved") &&
    Date.now() >= draft.expiresAt
  ) {
    const expired: EmailDraft = {
      ...draft,
      status: "expired",
    };

    drafts.set(draft.id, expired);
    return expired;
  }

  return draft;
}

export function createEmailDraft(
  input: CreateEmailDraftInput
): EmailDraft {
  const ownerId = validateOwner(input.ownerId);
  const to = validateRecipient(input.to);
  const subject = validateSubject(input.subject);
  const body = validateBody(input.body);

  if (!VALID_WORKFLOWS.has(input.workflow)) {
    throw new Error("Invalid email workflow.");
  }

  // Conversational drafts require valid origin and delivery mode.
  if (
    input.origin !== undefined ||
    input.deliveryMode !== undefined
  ) {
    if (
      input.origin !== "conversational-email" ||
      input.workflow !== "market-report" ||
      (input.deliveryMode !== "simulated" &&
        input.deliveryMode !== "live")
    ) {
      throw new Error("Invalid email draft metadata.");
    }
  }

  cleanupEmailDrafts();

  if (drafts.size >= MAX_DRAFTS) {
    throw new Error("Email draft storage capacity reached.");
  }

  const now = Date.now();

  const draft: EmailDraft = {
    id: randomUUID(),
    ownerId,
    to,
    subject,
    body,
    workflow: input.workflow,
    ...(input.origin !== undefined ? {
      origin: input.origin,
      deliveryMode: input.deliveryMode,
    } : {}),
    contentHash: calculateContentHash(to, subject, body, input),
    status: "pending_approval",
    createdAt: now,
    expiresAt: now + DEFAULT_TTL_MS,
  };

  drafts.set(draft.id, draft);

  return { ...draft };
}

function requireOwnedDraft(
  draftId: string,
  ownerId: string
): EmailDraft {
  validateOwner(ownerId);

  const draft = drafts.get(draftId);

  if (!draft || draft.ownerId !== ownerId) {
    throw new Error("Email draft not found.");
  }

  return refreshExpiration(draft);
}

export function getEmailDraft(
  draftId: string,
  ownerId: string
): EmailDraft {
  return { ...requireOwnedDraft(draftId, ownerId) };
}

export function listEmailDrafts(
  ownerId: string
): EmailDraft[] {
  validateOwner(ownerId);

  return Array.from(drafts.values())
    .filter(draft => draft.ownerId === ownerId)
    .map(draft => ({ ...refreshExpiration(draft) }))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}

export function cancelEmailDraft(
  draftId: string,
  ownerId: string
): EmailDraft {
  const draft = requireOwnedDraft(draftId, ownerId);

  if (
    draft.status !== "pending_approval" &&
    draft.status !== "approved"
  ) {
    throw new Error("This email draft cannot be cancelled.");
  }

  const cancelled: EmailDraft = {
    ...draft,
    status: "cancelled",
    cancelledAt: Date.now(),
  };

  drafts.set(draft.id, cancelled);

  return { ...cancelled };
}

function cleanupEmailDrafts(): void {
  const now = Date.now();

  const terminalStatuses = new Set<EmailDraftStatus>([
    "sent",
    "cancelled",
    "expired",
    "failed",
  ]);

  for (const storedDraft of drafts.values()) {
    const draft = refreshExpiration(storedDraft);

    if (!terminalStatuses.has(draft.status)) {
      continue;
    }

    const retentionStart = Math.max(
      draft.expiresAt,
      draft.approvedAt ?? 0,
      draft.sentAt ?? 0,
      draft.cancelledAt ?? 0
    );

    if (now - retentionStart >= RETENTION_MS) {
      drafts.delete(draft.id);
    }
  }
}

export function approveEmailDraft(
  draftId: string,
  ownerId: string,
  reviewedContentHash: string,
  confirmation: string
): EmailDraft {
  const draft = requireOwnedDraft(draftId, ownerId);

  if (draft.status !== "pending_approval") {
    throw new Error("This email draft cannot be approved.");
  }

  const expectedConfirmation = `APPROVE ${draft.id}`;

  if (confirmation !== expectedConfirmation) {
    throw new Error("Explicit draft approval is required.");
  }

  const currentHash = calculateContentHash(
    draft.to,
    draft.subject,
    draft.body,
    draft
  );

  if (
    reviewedContentHash !== draft.contentHash ||
    currentHash !== draft.contentHash
  ) {
    throw new Error("Email draft content verification failed.");
  }

  const approved: EmailDraft = {
    ...draft,
    status: "approved",
    approvedAt: Date.now(),
  };

  drafts.set(draft.id, approved);

  return { ...approved };
}

export async function sendApprovedEmail(
  draftId: string,
  ownerId: string,
  transport: EmailTransport
): Promise<EmailDeliveryResult> {
  const draft = requireOwnedDraft(draftId, ownerId);

  if (
    draft.status !== "approved" ||
    draft.approvedAt === undefined
  ) {
    throw new Error("Email requires valid approval before sending.");
  }

  if (
    calculateContentHash(draft.to, draft.subject, draft.body, draft) !==
    draft.contentHash
  ) {
    throw new Error("Email draft content verification failed.");
  }

  if (!transport || typeof transport.sendMail !== "function") {
    throw new Error("Email transport is unavailable.");
  }

  // Managed drafts must use a matching transport mode.
  if (
    draft.deliveryMode !== undefined &&
    transport.deliveryMode !== draft.deliveryMode
  ) {
    throw new Error("Email transport delivery mode mismatch.");
  }

  const sending: EmailDraft = {
    ...draft,
    status: "sending",
  };

  drafts.set(draft.id, sending);

  try {
    const acceptance = await transport.sendMail({
      to: sending.to,
      subject: sending.subject,
      text: sending.body,
    });

    if (
      sending.deliveryMode !== undefined &&
      !isEmailAcceptanceConfirmed(acceptance, sending.to)
    ) {
      throw new Error("Email acceptance could not be confirmed.");
    }

    drafts.set(draft.id, {
      ...sending,
      status: "sent",
      sentAt: Date.now(),
    });

    return {
      success: true,
      draftId: draft.id,
      status: "sent",
      message: "Approved email accepted by transport.",
    };
  } catch {
    drafts.set(draft.id, {
      ...sending,
      status: "failed",
    });

    return {
      success: false,
      draftId: draft.id,
      status: "failed",
      message: "Email delivery could not be confirmed. Manual review required.",
    };
  }
}
