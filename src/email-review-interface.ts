import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import {
  reviewEmailDraft,
  processEmailApproval,
} from "./email-approval-controller";

import type { EmailDraft } from "./email-types";

export function formatEmailReview(
  draft: EmailDraft
): string {
  return [
    "===== EMAIL REVIEW =====",
    `Draft ID: ${draft.id}`,
    `Workflow: ${draft.workflow}`,
    `Status: ${draft.status}`,
    `Recipient: ${JSON.stringify(draft.to)}`,
    `Subject: ${JSON.stringify(draft.subject)}`,
    `Expires: ${new Date(draft.expiresAt).toISOString()}`,
    `Content hash: ${draft.contentHash}`,
    "",
    "===== EMAIL BODY =====",
    JSON.stringify(draft.body),
    "===== END EMAIL BODY =====",
    "",
    "No email will be sent by this review interface.",
  ].join("\n");
}

export async function interactiveEmailReview(
  draftId: string,
  ownerId: string
): Promise<EmailDraft> {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("Interactive terminal required.");
  }

  const draft = reviewEmailDraft(draftId, ownerId);

  if (draft.status !== "pending_approval") {
    throw new Error("Draft is not pending approval.");
  }

  stdout.write(formatEmailReview(draft) + "\n\n");

  const rl = createInterface({
    input: stdin,
    output: stdout,
  });

  try {
    stdout.write(`To approve: APPROVE ${draft.id}\n`);
    stdout.write(`To reject: REJECT ${draft.id}\n`);
    stdout.write("Press Enter to leave unchanged.\n\n");

    const confirmation = await rl.question("Decision: ");

    if (
      confirmation !== `APPROVE ${draft.id}` &&
      confirmation !== `REJECT ${draft.id}`
    ) {
      return reviewEmailDraft(draft.id, ownerId);
    }

    return processEmailApproval({
      draftId: draft.id,
      ownerId,
      reviewedContentHash: draft.contentHash,
      confirmation,
      decision: confirmation.startsWith("APPROVE ")
        ? "approve"
        : "reject",
    });
  } finally {
    rl.close();
  }
}
