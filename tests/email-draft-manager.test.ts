import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createEmailDraft,
  getEmailDraft,
  listEmailDrafts,
  cancelEmailDraft,
  approveEmailDraft,
  sendApprovedEmail,
} from "../src/email-draft-manager";

import type {
  CreateEmailDraftInput,
  EmailTransport,
} from "../src/email-types";

const OWNER_A = "test-email-owner-a";
const OWNER_B = "test-email-owner-b";

function makeDraft(
  overrides: Partial<CreateEmailDraftInput> = {}
) {
  return createEmailDraft({
    ownerId: OWNER_A,
    to: "buyer@example.com",
    subject: "Property Search Summary",
    body: "Here are your matching properties.",
    workflow: "property-summary",
    ...overrides,
  });
}

test("new email draft requires approval", () => {
  const draft = makeDraft();

  assert.equal(draft.status, "pending_approval");
  assert.equal(draft.ownerId, OWNER_A);
  assert.equal(draft.to, "buyer@example.com");
  assert.equal(draft.approvedAt, undefined);
  assert.equal(draft.sentAt, undefined);
});

test("email drafts receive unique IDs", () => {
  const first = makeDraft();
  const second = makeDraft();

  assert.notEqual(first.id, second.id);
});

test("email draft contains a SHA-256 content hash", () => {
  const draft = makeDraft();

  assert.match(draft.contentHash, /^[a-f0-9]{64}$/);
});

test("email draft expires after 30 minutes", () => {
  const draft = makeDraft();

  assert.equal(
    draft.expiresAt - draft.createdAt,
    30 * 60 * 1000
  );
});

test("rejects invalid email recipient", () => {
  assert.throws(
    () => makeDraft({ to: "invalid-email" }),
    /recipient/i
  );
});

test("rejects multiple email recipients", () => {
  assert.throws(
    () => makeDraft({
      to: "buyer@example.com,other@example.com",
    }),
    /recipient/i
  );
});

test("rejects recipient header injection", () => {
  assert.throws(
    () => makeDraft({
      to: "buyer@example.com\r\nBcc: other@example.com",
    }),
    /recipient/i
  );
});

test("rejects subject header injection", () => {
  assert.throws(
    () => makeDraft({
      subject: "Report\r\nBcc: other@example.com",
    }),
    /subject/i
  );
});

test("rejects empty email subject", () => {
  assert.throws(
    () => makeDraft({ subject: " " }),
    /subject/i
  );
});

test("rejects empty email body", () => {
  assert.throws(
    () => makeDraft({ body: " " }),
    /body/i
  );
});

test("rejects invalid draft owner", () => {
  assert.throws(
    () => makeDraft({ ownerId: "" }),
    /owner/i
  );
});

test("owner can retrieve their own email draft", () => {
  const draft = makeDraft();

  assert.deepEqual(
    getEmailDraft(draft.id, OWNER_A),
    draft
  );
});

test("another user cannot retrieve an email draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => getEmailDraft(draft.id, OWNER_B),
    /not found/i
  );
});

test("draft listing isolates users", () => {
  const first = makeDraft();
  const second = makeDraft({ ownerId: OWNER_B });

  const results = listEmailDrafts(OWNER_A);

  assert.ok(results.some(d => d.id === first.id));
  assert.ok(!results.some(d => d.id === second.id));
  assert.ok(results.every(d => d.ownerId === OWNER_A));
});

test("owner can cancel a pending email draft", () => {
  const draft = makeDraft();
  const cancelled = cancelEmailDraft(draft.id, OWNER_A);

  assert.equal(cancelled.status, "cancelled");
  assert.ok(cancelled.cancelledAt);
  assert.equal(
    getEmailDraft(draft.id, OWNER_A).status,
    "cancelled"
  );
});

test("another user cannot cancel an email draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => cancelEmailDraft(draft.id, OWNER_B),
    /not found/i
  );

  assert.equal(
    getEmailDraft(draft.id, OWNER_A).status,
    "pending_approval"
  );
});

test("returned draft cannot mutate stored content", () => {
  const draft = makeDraft();

  Object.assign(draft, {
    to: "other@example.com",
    body: "Modified content",
    status: "approved",
  });

  const stored = getEmailDraft(draft.id, OWNER_A);

  assert.equal(stored.to, "buyer@example.com");
  assert.equal(stored.body, "Here are your matching properties.");
  assert.equal(stored.status, "pending_approval");
});

test("valid explicit confirmation approves a draft", () => {
  const draft = makeDraft();

  const approved = approveEmailDraft(
    draft.id,
    OWNER_A,
    draft.contentHash,
    `APPROVE ${draft.id}`
  );

  assert.equal(approved.status, "approved");
  assert.ok(approved.approvedAt);
  assert.equal(approved.sentAt, undefined);
});

test("generic yes does not approve an email", () => {
  const draft = makeDraft();

  assert.throws(
    () => approveEmailDraft(
      draft.id, OWNER_A, draft.contentHash, "yes"
    ),
    /explicit.*approval/i
  );

  assert.equal(
    getEmailDraft(draft.id, OWNER_A).status,
    "pending_approval"
  );
});

test("incorrect content hash prevents approval", () => {
  const draft = makeDraft();

  assert.throws(
    () => approveEmailDraft(
      draft.id, OWNER_A, "invalid-hash",
      `APPROVE ${draft.id}`
    ),
    /content verification/i
  );
});

test("another user cannot approve an email draft", () => {
  const draft = makeDraft();

  assert.throws(
    () => approveEmailDraft(
      draft.id, OWNER_B, draft.contentHash,
      `APPROVE ${draft.id}`
    ),
    /not found/i
  );
});

test("cancelled draft cannot be approved", () => {
  const draft = makeDraft();
  cancelEmailDraft(draft.id, OWNER_A);

  assert.throws(
    () => approveEmailDraft(
      draft.id, OWNER_A, draft.contentHash,
      `APPROVE ${draft.id}`
    ),
    /cannot be approved/i
  );
});

function makeMockTransport() {
  const messages: Array<{
    to: string;
    subject: string;
    text: string;
  }> = [];

  const transport: EmailTransport = {
    async sendMail(message) {
      messages.push({ ...message });
      return { accepted: [message.to] };
    },
  };

  return { transport, messages };
}

function approveDraft(draft: ReturnType<typeof makeDraft>) {
  return approveEmailDraft(
    draft.id,
    draft.ownerId,
    draft.contentHash,
    `APPROVE ${draft.id}`
  );
}

test("unapproved draft cannot invoke email transport", async () => {
  const draft = makeDraft();
  const { transport, messages } = makeMockTransport();

  await assert.rejects(
    sendApprovedEmail(draft.id, OWNER_A, transport),
    /requires valid approval/i
  );

  assert.equal(messages.length, 0);
});

test("another user cannot send an approved draft", async () => {
  const draft = makeDraft();
  approveDraft(draft);
  const { transport, messages } = makeMockTransport();

  await assert.rejects(
    sendApprovedEmail(draft.id, OWNER_B, transport),
    /not found/i
  );

  assert.equal(messages.length, 0);
});

test("cancelled draft cannot invoke email transport", async () => {
  const draft = makeDraft();
  approveDraft(draft);
  cancelEmailDraft(draft.id, OWNER_A);

  const { transport, messages } = makeMockTransport();

  await assert.rejects(
    sendApprovedEmail(draft.id, OWNER_A, transport),
    /requires valid approval/i
  );

  assert.equal(messages.length, 0);
});

test("approved draft sends exact reviewed content", async () => {
  const draft = makeDraft();
  approveDraft(draft);

  const { transport, messages } = makeMockTransport();

  const result = await sendApprovedEmail(
    draft.id, OWNER_A, transport
  );

  assert.equal(result.success, true);
  assert.equal(result.status, "sent");
  assert.equal(messages.length, 1);

  assert.deepEqual(messages[0], {
    to: draft.to,
    subject: draft.subject,
    text: draft.body,
  });

  const stored = getEmailDraft(draft.id, OWNER_A);

  assert.equal(stored.status, "sent");
  assert.ok(stored.sentAt);
});

test("sent draft cannot be sent again", async () => {
  const draft = makeDraft();
  approveDraft(draft);

  const { transport, messages } = makeMockTransport();

  await sendApprovedEmail(draft.id, OWNER_A, transport);

  await assert.rejects(
    sendApprovedEmail(draft.id, OWNER_A, transport),
    /requires valid approval/i
  );

  assert.equal(messages.length, 1);
});

test("approval alone does not send an email", () => {
  const draft = makeDraft();
  const approved = approveDraft(draft);

  assert.equal(approved.status, "approved");
  assert.equal(approved.sentAt, undefined);
});

test("concurrent requests cannot send the same draft twice", async () => {
  const draft = makeDraft();
  approveDraft(draft);

  let calls = 0;
  let release!: () => void;

  const pending = new Promise<void>(resolve => {
    release = resolve;
  });

  const transport: EmailTransport = {
    async sendMail() {
      calls++;
      await pending;
    },
  };

  const first = sendApprovedEmail(
    draft.id, OWNER_A, transport
  );

  try {
    assert.equal(
      getEmailDraft(draft.id, OWNER_A).status,
      "sending"
    );

    await assert.rejects(
      sendApprovedEmail(draft.id, OWNER_A, transport),
      /requires valid approval/i
    );

    assert.equal(calls, 1);
  } finally {
    release();
    await first;
  }

  assert.equal(
    getEmailDraft(draft.id, OWNER_A).status,
    "sent"
  );
});

test("transport failure prevents automatic retry", async () => {
  const draft = makeDraft();
  approveDraft(draft);

  let calls = 0;

  const transport: EmailTransport = {
    async sendMail() {
      calls++;
      throw new Error("Simulated SMTP failure");
    },
  };

  const result = await sendApprovedEmail(
    draft.id, OWNER_A, transport
  );

  assert.equal(result.success, false);
  assert.equal(result.status, "failed");

  await assert.rejects(
    sendApprovedEmail(draft.id, OWNER_A, transport),
    /requires valid approval/i
  );

  assert.equal(calls, 1);
});

test("expired pending draft cannot be approved", () => {
  const draft = makeDraft();
  const originalNow = Date.now;

  try {
    Date.now = () => draft.expiresAt + 1;

    assert.equal(
      getEmailDraft(draft.id, OWNER_A).status,
      "expired"
    );

    assert.throws(
      () => approveDraft(draft),
      /cannot be approved/i
    );
  } finally {
    Date.now = originalNow;
  }
});

test("expired approved draft cannot be sent", async () => {
  const draft = makeDraft();
  approveDraft(draft);

  const { transport, messages } = makeMockTransport();
  const originalNow = Date.now;

  try {
    Date.now = () => draft.expiresAt + 1;

    await assert.rejects(
      sendApprovedEmail(draft.id, OWNER_A, transport),
      /requires valid approval/i
    );

    assert.equal(messages.length, 0);

    assert.equal(
      getEmailDraft(draft.id, OWNER_A).status,
      "expired"
    );
  } finally {
    Date.now = originalNow;
  }
});

test("draft expires exactly at expiration timestamp", () => {
  const draft = makeDraft();
  const originalNow = Date.now;

  try {
    Date.now = () => draft.expiresAt;

    assert.equal(
      getEmailDraft(draft.id, OWNER_A).status,
      "expired"
    );
  } finally {
    Date.now = originalNow;
  }
});

test("rejects unsupported email workflow", () => {
  assert.throws(
    () => makeDraft({
      workflow: "unsupported-workflow" as any,
    }),
    /workflow/i
  );
});

test("rejects non-string email recipient", () => {
  assert.throws(
    () => makeDraft({ to: 123 as any }),
    /recipient/i
  );
});

test("rejects non-string email subject", () => {
  assert.throws(
    () => makeDraft({ subject: null as any }),
    /subject/i
  );
});

test("rejects non-string email body", () => {
  assert.throws(
    () => makeDraft({ body: {} as any }),
    /body/i
  );
});

test("rejects oversized email subject", () => {
  assert.throws(
    () => makeDraft({ subject: "A".repeat(201) }),
    /subject/i
  );
});

test("rejects oversized email body", () => {
  assert.throws(
    () => makeDraft({ body: "A".repeat(50001) }),
    /body/i
  );
});

test("approval phrase must reference the correct draft", () => {
  const first = makeDraft();
  const second = makeDraft();

  assert.throws(
    () => approveEmailDraft(
      first.id,
      OWNER_A,
      first.contentHash,
      `APPROVE ${second.id}`
    ),
    /explicit.*approval/i
  );
});

test("terminal draft is retained within retention period", () => {
  const draft = makeDraft();
  cancelEmailDraft(draft.id, OWNER_A);

  const originalNow = Date.now;

  try {
    Date.now = () => draft.expiresAt + 60 * 60 * 1000;

    makeDraft();

    assert.equal(
      getEmailDraft(draft.id, OWNER_A).status,
      "cancelled"
    );
  } finally {
    Date.now = originalNow;
  }
});

test("old terminal draft is removed during cleanup", () => {
  const draft = makeDraft();
  cancelEmailDraft(draft.id, OWNER_A);

  const originalNow = Date.now;

  try {
    Date.now = () =>
      draft.expiresAt + 24 * 60 * 60 * 1000 + 1;

    makeDraft();

    assert.throws(
      () => getEmailDraft(draft.id, OWNER_A),
      /not found/i
    );
  } finally {
    Date.now = originalNow;
  }
});
