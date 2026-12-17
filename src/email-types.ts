export type EmailWorkflowType =
  | "property-summary"
  | "property-comparison"
  | "market-report"
  | "listing-alert"
  | "recommendation-digest";

export type EmailDraftStatus =
  | "pending_approval"
  | "approved"
  | "sending"
  | "sent"
  | "cancelled"
  | "expired"
  | "failed";

export interface CreateEmailDraftInput {
  ownerId: string;
  to: string;
  subject: string;
  body: string;
  workflow: EmailWorkflowType;
}

export interface EmailDraft {
  readonly id: string;
  readonly ownerId: string;
  readonly to: string;
  readonly subject: string;
  readonly body: string;
  readonly workflow: EmailWorkflowType;
  readonly contentHash: string;
  readonly status: EmailDraftStatus;
  readonly createdAt: number;
  readonly expiresAt: number;
  readonly approvedAt?: number;
  readonly sentAt?: number;
  readonly cancelledAt?: number;
}

export interface EmailDeliveryResult {
  success: boolean;
  draftId: string;
  status: EmailDraftStatus;
  message: string;
}

export interface EmailTransport {
  sendMail(message: {
    to: string;
    subject: string;
    text: string;
  }): Promise<unknown>;
}
