import { createEmailDraft } from "../src/email-draft-manager";
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  handleConversationalEmail,
  type ConversationalEmailDependencies,
} from "../src/conversational-email-workflow";

import {
  getEmailDraft,
} from "../src/email-draft-manager";

import type {
  OrchestratorResult,
} from "../src/orchestrator";

const OWNER = "test-email-owner";
const OTHER_OWNER = "test-other-owner";
const RECIPIENT = "buyer@example.com";

const REQUEST =
  `Draft an email with the Irvine market report to ${RECIPIENT}`;

const SUBJECT = "Housing Market Summary - Irvine";
const BODY = "Synthetic market report for testing only.";

function makeResult(): OrchestratorResult {
  return {
    intent: "email",
    agents: ["email"],
    route: "email-draft",
    reply: BODY,
    executionTimeMs: 1,
    results: [{
      agent: "email",
      route: "email-draft",
      reply: BODY,
      count: 10,
      data: {
        subject: SUBJECT,
        body: BODY,
      },
    }],
  };
}

function setup(
  overrides: Partial<ConversationalEmailDependencies> = {}
) {
  const sent: Array<{
    to: string;
    subject: string;
    text: string;
  }> = [];

  const dependencies: ConversationalEmailDependencies = {
    orchestrate: async () => makeResult(),
    isRecipientAllowed: (owner, recipient) =>
      owner === OWNER && recipient === RECIPIENT,
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail(message) {
        sent.push(message);
        return { accepted: [message.to], rejected: [] };
      },
    }),
    deliveryMode: "simulated",
    ...overrides,
  };

  return { dependencies, sent };
}

async function prepareDraft(
  dependencies: ConversationalEmailDependencies
) {
  const result = await handleConversationalEmail(
    REQUEST,
    OWNER,
    dependencies
  );

  assert.ok(result);
  assert.equal(result.success, true);
  assert.equal(result.route, "email-pending-approval");

  const match = result.reply.match(
    /APPROVE ([0-9a-f-]{36}) ([0-9a-f]{64})/
  );

  assert.ok(match);

  return {
    result,
    id: match[1],
    hash: match[2],
    approval: match[0],
    rejection: `REJECT ${match[1]} ${match[2]}`,
  };
}

test("preserves ordinary property search requests", async () => {
  const { dependencies } = setup();

  const result = await handleConversationalEmail(
    "Find homes in Irvine",
    OWNER,
    dependencies
  );

  assert.equal(result, null);
});

test("preserves email preview requests without recipients", async () => {
  const { dependencies } = setup();

  const result = await handleConversationalEmail(
    "Draft an email with the Irvine market report",
    OWNER,
    dependencies
  );

  assert.equal(result, null);
});

test("creates a complete managed email preview", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  assert.ok(draft.result.reply.includes(RECIPIENT));
  assert.ok(draft.result.reply.includes(SUBJECT));
  assert.ok(draft.result.reply.includes(BODY));
  assert.ok(draft.result.reply.includes("No email has been sent."));

  const stored = getEmailDraft(draft.id, OWNER);

  assert.equal(stored.status, "pending_approval");
  assert.equal(stored.contentHash, draft.hash);
  assert.equal(stored.workflow, "market-report");
  assert.equal(sent.length, 0);
});

test("rejects unauthorized recipients", async () => {
  const { dependencies, sent } = setup();

  const result = await handleConversationalEmail(
    "Draft a market email to unknown@example.com",
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-recipient-not-authorized");
  assert.equal(sent.length, 0);
});

test("rejects multiple email recipients", async () => {
  const { dependencies, sent } = setup();

  const result = await handleConversationalEmail(
    `Draft a market email to other@example.com and to ${RECIPIENT}`,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-invalid-recipient");
  assert.equal(sent.length, 0);
});

test("requires explicit approval before delivery", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    "Yes, go ahead",
    OWNER,
    dependencies
  );

  assert.equal(result, null);
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects approval without draft ID and hash", async () => {
  const { dependencies, sent } = setup();

  const result = await handleConversationalEmail(
    "APPROVE",
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-invalid-confirmation");
  assert.equal(sent.length, 0);
});

test("rejects approval with an incorrect content hash", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const wrongHash =
    (draft.hash[0] === "0" ? "1" : "0") + draft.hash.slice(1);

  const result = await handleConversationalEmail(
    `APPROVE ${draft.id} ${wrongHash}`,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-approval-rejected");
  assert.equal(sent.length, 0);
});


test("rejects approval by another user", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OTHER_OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("delivers an explicitly approved email using simulation", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, true);
  assert.equal(result?.route, "email-simulated");
  assert.ok(result?.reply.includes("No actual email was sent."));
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], {
    to: RECIPIENT,
    subject: SUBJECT,
    text: BODY,
  });
  assert.equal(getEmailDraft(draft.id, OWNER).status, "sent");
});

test("prevents duplicate email delivery", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  const duplicate = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(duplicate?.success, false);
  assert.equal(sent.length, 1);
});

test("cancels an explicitly rejected draft", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.rejection, OWNER, dependencies
  );

  assert.equal(result?.success, true);
  assert.equal(result?.route, "email-cancelled");
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "cancelled"
  );
});

test("prevents approval after rejection", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  await handleConversationalEmail(
    draft.rejection, OWNER, dependencies
  );

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(sent.length, 0);
});

test("rechecks recipient authorization before approval", async () => {
  let authorized = true;

  const { dependencies, sent } = setup({
    isRecipientAllowed: () => authorized,
  });

  const draft = await prepareDraft(dependencies);
  authorized = false;

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-recipient-not-authorized");
  assert.equal(sent.length, 0);
});

test("preserves pending draft when transport is unavailable", async () => {
  const { dependencies } = setup({
    createTransport: () => {
      throw new Error("Transport disabled");
    },
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-transport-unavailable");
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("reports transport failure without claiming delivery", async () => {
  let attempts = 0;

  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        attempts++;
        throw new Error("Synthetic transport failure");
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(attempts, 1);
  assert.equal(getEmailDraft(draft.id, OWNER).status, "failed");

  await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(attempts, 1);
});

test("rejects incomplete generated email content", async () => {
  const { dependencies, sent } = setup({
    orchestrate: async () => ({
      ...makeResult(),
      results: [],
    }),
  });

  const result = await handleConversationalEmail(
    REQUEST, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-draft-unavailable");
  assert.equal(sent.length, 0);
});

test("rejects oversized email previews without truncation", async () => {
  const { dependencies, sent } = setup({
    orchestrate: async () => {
      const result = makeResult();

      result.results[0].data = {
        subject: SUBJECT,
        body: "X".repeat(5000),
      };

      return result;
    },
  });

  const result = await handleConversationalEmail(
    REQUEST, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-preview-too-large");
  assert.equal(sent.length, 0);
});

test("prevents concurrent duplicate approval", async () => {
  let attempts = 0;

  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        attempts++;
        await new Promise(resolve => setTimeout(resolve, 20));
        return { accepted: [RECIPIENT], rejected: [] };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const results = await Promise.all([
    handleConversationalEmail(draft.approval, OWNER, dependencies),
    handleConversationalEmail(draft.approval, OWNER, dependencies),
  ]);

  assert.equal(attempts, 1);
  assert.equal(
    results.filter(result => result?.success).length,
    1
  );
});

test("rejects simulated draft approval under live mode", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  let transportCalls = 0;

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    {
      ...dependencies,
      deliveryMode: "live",
      createTransport: () => {
        transportCalls++;
        throw new Error("Transport must not be created");
      },
    }
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-mode-mismatch");
  assert.equal(transportCalls, 0);
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects live draft approval under simulated mode", async () => {
  const { dependencies, sent } = setup({
    deliveryMode: "live",
  });

  const draft = await prepareDraft(dependencies);
  let transportCalls = 0;

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    {
      ...dependencies,
      deliveryMode: "simulated",
      createTransport: () => {
        transportCalls++;
        throw new Error("Transport must not be created");
      },
    }
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-mode-mismatch");
  assert.equal(transportCalls, 0);
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects transport without delivery mode", async () => {
  let attempts = 0;

  const { dependencies } = setup({
    createTransport: () => ({
      async sendMail() {
        attempts++;
        return { accepted: [RECIPIENT], rejected: [] };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-transport-unavailable");
  assert.equal(attempts, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects mismatched transport and preserves pending draft", async () => {
  let attempts = 0;

  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "live",
      async sendMail() {
        attempts++;
        return { accepted: [RECIPIENT], rejected: [] };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-transport-unavailable");
  assert.equal(attempts, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects approval of non-conversational drafts", async () => {
  const { dependencies, sent } = setup();

  const draft = createEmailDraft({
    ownerId: OWNER,
    to: RECIPIENT,
    subject: SUBJECT,
    body: BODY,
    workflow: "market-report",
  });

  const result = await handleConversationalEmail(
    `APPROVE ${draft.id} ${draft.contentHash}`,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-workflow-not-authorized");
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "pending_approval"
  );
});

test("rejects expired conversational email approval", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);
  const stored = getEmailDraft(draft.id, OWNER);

  const originalNow = Date.now;

  try {
    Date.now = () => stored.expiresAt;

    const result = await handleConversationalEmail(
      draft.approval, OWNER, dependencies
    );

    assert.equal(result?.success, false);
    assert.equal(result?.route, "email-approval-rejected");
    assert.equal(sent.length, 0);
    assert.equal(
      getEmailDraft(draft.id, OWNER).status,
      "expired"
    );
  } finally {
    Date.now = originalNow;
  }
});

test("allows draft cancellation after delivery mode changes", async () => {
  const { dependencies, sent } = setup();
  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.rejection,
    OWNER,
    {
      ...dependencies,
      deliveryMode: "live",
    }
  );

  assert.equal(result?.success, true);
  assert.equal(result?.route, "email-cancelled");
  assert.equal(sent.length, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "cancelled"
  );
});

test("discloses delivery mode in managed email previews", async () => {
  const simulated = setup();
  const simulatedDraft = await prepareDraft(
    simulated.dependencies
  );

  assert.ok(
    simulatedDraft.result.reply.includes(
      "Delivery mode: SIMULATED - No actual email will be sent."
    )
  );

  const live = setup({ deliveryMode: "live" });
  const liveDraft = await prepareDraft(live.dependencies);

  assert.ok(
    liveDraft.result.reply.includes(
      "Delivery mode: LIVE - Approval will initiate actual email delivery."
    )
  );

  assert.equal(simulated.sent.length, 0);
  assert.equal(live.sent.length, 0);
});

test("binds delivery mode to the draft content hash", async () => {
  const simulated = setup();
  const live = setup({ deliveryMode: "live" });

  const simulatedDraft = await prepareDraft(
    simulated.dependencies
  );

  const liveDraft = await prepareDraft(
    live.dependencies
  );

  const a = getEmailDraft(simulatedDraft.id, OWNER);
  const b = getEmailDraft(liveDraft.id, OWNER);

  assert.equal(a.to, b.to);
  assert.equal(a.subject, b.subject);
  assert.equal(a.body, b.body);
  assert.equal(a.origin, "conversational-email");
  assert.equal(b.origin, "conversational-email");

  assert.equal(a.deliveryMode, "simulated");
  assert.equal(b.deliveryMode, "live");

  assert.notEqual(a.contentHash, b.contentHash);
  assert.equal(a.contentHash.length, 64);
  assert.equal(b.contentHash.length, 64);

  assert.equal(simulated.sent.length, 0);
  assert.equal(live.sent.length, 0);
});

test("prevents direct draft manager transport mode bypass", async () => {
  const {
    approveEmailDraft,
    sendApprovedEmail,
  } = await import("../src/email-draft-manager");

  const { dependencies } = setup();
  const draft = await prepareDraft(dependencies);

  approveEmailDraft(
    draft.id,
    OWNER,
    draft.hash,
    `APPROVE ${draft.id}`
  );

  let attempts = 0;

  await assert.rejects(
    () => sendApprovedEmail(draft.id, OWNER, {
      deliveryMode: "live",
      async sendMail() {
        attempts++;
        return { accepted: [RECIPIENT], rejected: [] };
      },
    }),
    /delivery mode mismatch/
  );

  assert.equal(attempts, 0);
  assert.equal(
    getEmailDraft(draft.id, OWNER).status,
    "approved"
  );
});

test("fails managed delivery when transport accepts a different recipient", async () => {
  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        return {
          accepted: ["other@example.com"],
          rejected: [],
        };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});

test("fails managed delivery when acceptance response is missing", async () => {
  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        return undefined;
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});

test("fails managed delivery when multiple recipients are accepted", async () => {
  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        return {
          accepted: [RECIPIENT, "other@example.com"],
          rejected: [],
        };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});

test("fails managed delivery when transport reports rejected recipients", async () => {
  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        return {
          accepted: [RECIPIENT],
          rejected: ["other@example.com"],
        };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});

test("fails managed delivery when rejected array is missing", async () => {
  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        return { accepted: [RECIPIENT] };
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const result = await handleConversationalEmail(
    draft.approval,
    OWNER,
    dependencies
  );

  assert.equal(result?.success, false);
  assert.equal(result?.route, "email-delivery-failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});

test("prevents repeated delivery after unconfirmed acceptance", async () => {
  let deliveryAttempts = 0;

  const { dependencies } = setup({
    createTransport: () => ({
      deliveryMode: "simulated",
      async sendMail() {
        deliveryAttempts++;
        return undefined;
      },
    }),
  });

  const draft = await prepareDraft(dependencies);

  const first = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(first?.success, false);
  assert.equal(first?.route, "email-delivery-failed");

  const second = await handleConversationalEmail(
    draft.approval, OWNER, dependencies
  );

  assert.equal(second?.success, false);
  assert.equal(second?.route, "email-approval-rejected");
  assert.equal(deliveryAttempts, 1);
  assert.equal(getEmailDraft(draft.id, OWNER)?.status, "failed");
  assert.equal(getEmailDraft(draft.id, OWNER)?.sentAt, undefined);
});
