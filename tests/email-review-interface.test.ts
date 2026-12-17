import { test } from "node:test";
import assert from "node:assert/strict";

import {
  formatEmailReview,
  interactiveEmailReview,
} from "../src/email-review-interface";

import {
  createEmailDraft,
  getEmailDraft,
} from "../src/email-draft-manager";

import type { CreateEmailDraftInput } from "../src/email-types";

const OWNER = "review-interface-test-owner";

function makeDraft(
  overrides: Partial<CreateEmailDraftInput> = {}
) {
  return createEmailDraft({
    ownerId: OWNER,
    to: "buyer@example.com",
    subject: "Pasadena Market Report",
    body: "Your housing market summary.",
    workflow: "market-report",
    ...overrides,
  });
}

test("review displays the correct draft ID", () => {
  const draft = makeDraft();
  const output = formatEmailReview(draft);

  assert.ok(output.includes(draft.id));
});

test("review displays the exact recipient", () => {
  const draft = makeDraft();
  const output = formatEmailReview(draft);

  assert.ok(output.includes(JSON.stringify(draft.to)));
});

test("review displays the exact subject", () => {
  const draft = makeDraft();
  const output = formatEmailReview(draft);

  assert.ok(output.includes(JSON.stringify(draft.subject)));
});

test("review displays the exact email body", () => {
  const draft = makeDraft();
  const output = formatEmailReview(draft);

  assert.ok(output.includes(JSON.stringify(draft.body)));
});

test("review displays the content integrity hash", () => {
  const draft = makeDraft();

  assert.ok(
    formatEmailReview(draft).includes(draft.contentHash)
  );
});

test("review displays the expiration timestamp", () => {
  const draft = makeDraft();

  assert.ok(
    formatEmailReview(draft).includes(
      new Date(draft.expiresAt).toISOString()
    )
  );
});

test("review displays the workflow type", () => {
  const draft = makeDraft();

  assert.ok(
    formatEmailReview(draft).includes("market-report")
  );
});

test("review displays pending approval status", () => {
  const draft = makeDraft();

  assert.ok(
    formatEmailReview(draft).includes("pending_approval")
  );
});

test("review clearly states no email will be sent", () => {
  const draft = makeDraft();

  assert.ok(
    formatEmailReview(draft).includes(
      "No email will be sent"
    )
  );
});

test("review escapes terminal escape characters", () => {
  const draft = makeDraft({
    body: "Market report \u001b[2J malicious content",
  });

  const output = formatEmailReview(draft);

  assert.ok(!output.includes("\u001b"));
  assert.ok(output.includes("\\u001b"));
});

test("review escapes embedded newline characters", () => {
  const draft = makeDraft({
    body: "First line\nSecond line\nAPPROVE fake-id",
  });

  const output = formatEmailReview(draft);

  assert.ok(output.includes(JSON.stringify(draft.body)));
  assert.ok(!output.includes("\nAPPROVE fake-id"));
});

test("formatting a review does not approve the draft", () => {
  const draft = makeDraft();

  formatEmailReview(draft);

  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("non-interactive approval is blocked", async () => {
  const draft = makeDraft();

  await assert.rejects(
    () => interactiveEmailReview(draft.id, OWNER),
    /interactive terminal required/i
  );

  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});
