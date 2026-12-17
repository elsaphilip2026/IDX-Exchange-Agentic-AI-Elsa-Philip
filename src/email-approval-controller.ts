import {
  getEmailDraft,
  approveEmailDraft,
  cancelEmailDraft,
} from "./email-draft-manager";

import type { EmailDraft } from "./email-types";

export interface EmailApprovalRequest {
  draftId: string;
  ownerId: string;
  reviewedContentHash: string;
  confirmation: string;
  decision: "approve" | "reject";
}

export function reviewEmailDraft(
  draftId: string,
  ownerId: string
): EmailDraft {
  return getEmailDraft(draftId, ownerId);
}

export function processEmailApproval(
  request: EmailApprovalRequest
): EmailDraft {
  const draft = getEmailDraft(
    request.draftId,
    request.ownerId
  );

  if (request.reviewedContentHash !== draft.contentHash) {
    throw new Error("Reviewed email content does not match.");
  }

  if (request.decision === "reject") {
    if (request.confirmation !== `REJECT ${draft.id}`) {
      throw new Error("Explicit rejection is required.");
    }

    return cancelEmailDraft(draft.id, request.ownerId);
  }

  if (request.decision !== "approve") {
    throw new Error("Invalid approval decision.");
  }

  return approveEmailDraft(
    draft.id,
    request.ownerId,
    request.reviewedContentHash,
    request.confirmation
  );
}
