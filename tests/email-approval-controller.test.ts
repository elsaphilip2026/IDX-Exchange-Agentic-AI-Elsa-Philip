import { test } from "node:test";
import assert from "node:assert/strict";

import {
  reviewEmailDraft,
  processEmailApproval,
} from "../src/email-approval-controller";

import {
  createEmailDraft,
  getEmailDraft,
} from "../src/email-draft-manager";

import type {
  EmailApprovalRequest,
} from "../src/email-approval-controller";

const OWNER = "approval-test-owner";
const OTHER_OWNER = "another-test-owner";

function makeDraft() {
  return createEmailDraft({
    ownerId: OWNER,
    to: "buyer@example.com",
    subject: "Weekly Market Report",
    body: "Your weekly housing market summary.",
    workflow: "market-report",
  });
}

function makeRequest(
  draft: ReturnType<typeof makeDraft>,
  overrides: Partial<EmailApprovalRequest> = {}
): EmailApprovalRequest {
  return {
    draftId: draft.id,
    ownerId: OWNER,
    reviewedContentHash: draft.contentHash,
    confirmation: `APPROVE ${draft.id}`,
    decision: "approve",
    ...overrides,
  };
}

test("owner can review exact email content", () => {
  const draft = makeDraft();
  const reviewed = reviewEmailDraft(draft.id, OWNER);

  assert.deepEqual(reviewed, draft);
});

test("another user cannot review the draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => reviewEmailDraft(draft.id, OTHER_OWNER),
    /not found/i
  );
});

test("explicit approval changes draft status", () => {
  const draft = makeDraft();
  const result = processEmailApproval(makeRequest(draft));

  assert.equal(result.status, "approved");
  assert.ok(result.approvedAt);
  assert.equal(result.sentAt, undefined);
});

test("explicit rejection cancels the draft", () => {
  const draft = makeDraft();

  const result = processEmailApproval(
    makeRequest(draft, {
      decision: "reject",
      confirmation: `REJECT ${draft.id}`,
    })
  );

  assert.equal(result.status, "cancelled");
  assert.ok(result.cancelledAt);
});

test("generic confirmation cannot approve a draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, { confirmation: "yes" })
    ),
    /explicit.*approval/i
  );
});

test("generic rejection cannot cancel a draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, {
        decision: "reject",
        confirmation: "no",
      })
    ),
    /explicit rejection/i
  );

  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("incorrect reviewed content hash blocks approval", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, {
        reviewedContentHash: "incorrect-hash",
      })
    ),
    /content does not match/i
  );
});

test("another user cannot approve the draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, { ownerId: OTHER_OWNER })
    ),
    /not found/i
  );
});

test("another user cannot reject the draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, {
        ownerId: OTHER_OWNER,
        decision: "reject",
        confirmation: `REJECT ${draft.id}`,
      })
    ),
    /not found/i
  );
});

test("invalid approval decision is rejected", () => {
  const draft = makeDraft();

  assert.throws(
    () => processEmailApproval(
      makeRequest(draft, {
        decision: "send" as any,
      })
    ),
    /invalid approval decision/i
  );
});

test("repeated approval is rejected", () => {
  const draft = makeDraft();

  processEmailApproval(makeRequest(draft));

  assert.throws(
    () => processEmailApproval(makeRequest(draft)),
    /cannot be approved/i
  );
});

test("rejected draft cannot subsequently be approved", () => {
  const draft = makeDraft();

  processEmailApproval(
    makeRequest(draft, {
      decision: "reject",
      confirmation: `REJECT ${draft.id}`,
    })
  );

  assert.throws(
    () => processEmailApproval(makeRequest(draft)),
    /cannot be approved/i
  );
});

test("approval does not trigger email delivery", () => {
  const draft = makeDraft();

  processEmailApproval(makeRequest(draft));

  const stored = getEmailDraft(draft.id, OWNER);

  assert.equal(stored.status, "approved");
  assert.equal(stored.sentAt, undefined);
});
