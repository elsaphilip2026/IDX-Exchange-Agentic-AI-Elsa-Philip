import assert from "node:assert/strict";

import {
  onWhatsAppMessage,
  type WhatsAppHandlerDependencies,
} from "../src/whatsapp-handler";

import {
  getWhatsAppSessionId,
} from "../src/whatsapp-session-manager";

import {
  createEmailRuntimeDependencies,
} from "../src/email-runtime-config";

import {
  getEmailDraft,
  sendApprovedEmail,
} from "../src/email-draft-manager";

import {
  formatForWhatsApp,
} from "../src/whatsapp-formatter";

const USER = "15550001234";
const OWNER = getWhatsAppSessionId(USER);
const RECIPIENT = "buyer@example.com";

const SUBJECT = "Irvine Housing Market Report";

const BODY = [
  "Dear Buyer,",
  "",
  "This is a synthetic housing market report.",
  "No actual MLS statistics are included.",
  "",
  "Best regards,",
  "IDX Exchange AI Assistant",
].join("\n");

const runtime = createEmailRuntimeDependencies({
  IDX_EMAIL_MODE: "simulated",
  IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
    [OWNER]: [RECIPIENT],
  }),
  EMAIL_SEND_ENABLED: "false",
});

assert.ok(runtime);
assert.equal(runtime.deliveryMode, "simulated");

let deliveryCount = 0;

const transport = runtime.createTransport();

assert.equal(transport.deliveryMode, "simulated");

const countedTransport = {
  deliveryMode: "simulated" as const,

  async sendMail(message: {
    to: string;
    subject: string;
    text: string;
  }) {
    assert.equal(message.to, RECIPIENT);
    assert.equal(message.subject, SUBJECT);
    assert.equal(message.text, BODY);

    deliveryCount++;

    return transport.sendMail(message);
  },
};

const dependencies: WhatsAppHandlerDependencies = {
  async orchestrate(query, ownerId) {
    assert.equal(ownerId, OWNER);
    assert.match(query, /Irvine/i);

    return {
      intent: "email",
      agents: ["email"],
      route: "email-draft",
      reply: BODY,
      executionTimeMs: 1,
      results: [
        {
          agent: "email",
          route: "email-draft",
          reply: BODY,
          count: 10,
          data: {
            subject: SUBJECT,
            body: BODY,
          },
        },
      ],
    };
  },

  formatResponse: formatForWhatsApp,

  emailWorkflow: {
    ...runtime,
    createTransport: () => countedTransport,
  },
};

async function main() {
  console.log("===== WEEK 12 CONVERSATIONAL EMAIL DEMO =====");
  console.log("Mode: SIMULATION ONLY");
  console.log("Data: SYNTHETIC\n");

  const request =
    `Draft an email with the Irvine market report to ${RECIPIENT}`;

  console.log("USER:", request);

  const preview = await onWhatsAppMessage(
    request,
    USER,
    dependencies
  );

  assert.equal(preview.success, true);
  assert.equal(preview.route, "email-pending-approval");
  assert.equal(deliveryCount, 0);

  console.log("\nASSISTANT:");
  console.log(preview.reply);

  const match = preview.reply.match(
    /APPROVE ([0-9a-f-]{36}) ([0-9a-f]{64})/
  );

  assert.ok(match);

  const draftId = match[1];
  const contentHash = match[2];
  const approval = match[0];

  const draft = getEmailDraft(draftId, OWNER);

  assert.equal(draft?.status, "pending_approval");
  assert.equal(draft?.to, RECIPIENT);
  assert.equal(draft?.subject, SUBJECT);
  assert.equal(draft?.body, BODY);
  assert.equal(draft?.contentHash, contentHash);
  assert.equal(draft?.deliveryMode, "simulated");

  console.log("\nPASS: Complete managed draft created.");
  console.log("PASS: No delivery during draft creation.");

  await assert.rejects(
    () => sendApprovedEmail(
      draftId,
      OWNER,
      countedTransport
    )
  );

  assert.equal(deliveryCount, 0);

  console.log("PASS: Delivery before approval blocked.");

  const incorrectHash =
    (contentHash[0] === "a" ? "b" : "a") +
    contentHash.slice(1);

  const invalidApproval =
    `APPROVE ${draftId} ${incorrectHash}`;

  console.log("\nUSER: Approval with incorrect content hash");

  const rejected = await onWhatsAppMessage(
    invalidApproval,
    USER,
    dependencies
  );

  assert.equal(rejected.success, false);
  assert.equal(rejected.route, "email-approval-rejected");
  assert.equal(deliveryCount, 0);

  assert.equal(
    getEmailDraft(draftId, OWNER)?.status,
    "pending_approval"
  );

  console.log("ASSISTANT:", rejected.reply);
  console.log("PASS: Incorrect approval rejected.");

  console.log("\nUSER:", approval);

  const approved = await onWhatsAppMessage(
    approval,
    USER,
    dependencies
  );

  assert.equal(approved.success, true);
  assert.equal(approved.route, "email-simulated");
  assert.match(approved.reply, /No actual email was sent/);
  assert.equal(deliveryCount, 1);

  const delivered = getEmailDraft(draftId, OWNER);

  assert.equal(delivered?.status, "sent");
  assert.ok(delivered?.approvedAt);
  assert.ok(delivered?.sentAt);

  console.log("ASSISTANT:", approved.reply);
  console.log("PASS: Explicit approval verified.");
  console.log("PASS: Simulated delivery completed.");

  console.log("\nUSER: Repeating the same approval");

  const duplicate = await onWhatsAppMessage(
    approval,
    USER,
    dependencies
  );

  assert.equal(duplicate.success, false);
  assert.equal(duplicate.route, "email-approval-rejected");
  assert.equal(deliveryCount, 1);

  console.log("ASSISTANT:", duplicate.reply);
  console.log("PASS: Duplicate delivery blocked.");

  console.log("\n===== FINAL DEMO SUMMARY =====");
  console.log("Draft status:", delivered?.status);
  console.log("Delivery mode: SIMULATED");
  console.log("Simulated deliveries:", deliveryCount);
  console.log("Actual emails sent: 0");
  console.log("RESULT: ALL DEMONSTRATION CHECKS PASSED");
}

main().catch((error) => {
  console.error("FAIL: Conversational email demonstration.");
  console.error(error);
  process.exitCode = 1;
});
