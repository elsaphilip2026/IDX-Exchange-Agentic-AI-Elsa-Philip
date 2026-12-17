import assert from "node:assert/strict";

import {
  createEmailDraft,
  getEmailDraft,
  sendApprovedEmail,
} from "../src/email-draft-manager";

import {
  interactiveEmailReview,
} from "../src/email-review-interface";

import type { EmailTransport } from "../src/email-types";

const OWNER = "email-demo-operator";

let deliveryCount = 0;

const simulatedTransport: EmailTransport = {
  async sendMail(message) {
    deliveryCount++;

    console.log("\n===== SIMULATED DELIVERY =====");
    console.log("Recipient:", message.to);
    console.log("Subject:", message.subject);
    console.log("Body:", message.text);
    console.log("No actual email was sent.");

    return {
      accepted: [message.to],
      rejected: [],
      simulated: true,
    };
  },
};

async function main() {
  console.log("===== WEEK 11 EMAIL APPROVAL DEMO =====");
  console.log("Mode: SIMULATION ONLY\n");

  const draft = createEmailDraft({
    ownerId: OWNER,
    to: "buyer@example.com",
    subject: "Pasadena Housing Market Report",
    body: [
      "Dear Buyer,",
      "",
      "This is a demonstration of a weekly housing market report.",
      "Actual market statistics are not included in this demo.",
      "",
      "Best regards,",
      "IDX Exchange AI Assistant",
    ].join("\n"),
    workflow: "market-report",
  });

  console.log("Draft created:", draft.id);
  console.log("Initial status:", draft.status);

  assert.equal(draft.status, "pending_approval");

  await assert.rejects(
    () => sendApprovedEmail(
      draft.id,
      OWNER,
      simulatedTransport
    )
  );

  assert.equal(deliveryCount, 0);

  console.log(
    "PASS: Delivery before approval was blocked.\n"
  );

  const reviewed = await interactiveEmailReview(
    draft.id,
    OWNER
  );

  console.log("\nReview status:", reviewed.status);

  if (reviewed.status !== "approved") {
    assert.equal(deliveryCount, 0);
    console.log("PASS: No delivery without approval.");
    return;
  }

  const result = await sendApprovedEmail(
    draft.id,
    OWNER,
    simulatedTransport
  );

  assert.equal(result.success, true);
  assert.equal(deliveryCount, 1);

  console.log("\n===== DELIVERY RESULT =====");
  console.log("Success:", result.success);
  console.log("Status:", result.status);
  console.log("Simulated delivery count:", deliveryCount);

  await assert.rejects(
    () => sendApprovedEmail(
      draft.id,
      OWNER,
      simulatedTransport
    )
  );

  assert.equal(deliveryCount, 1);

  console.log("PASS: Duplicate delivery was blocked.");

  const finalDraft = getEmailDraft(draft.id, OWNER);

  assert.equal(finalDraft.status, "sent");

  console.log("\n===== FINAL DEMO SUMMARY =====");
  console.log("Final draft status:", finalDraft.status);
  console.log("Delivery mode: SIMULATED");
  console.log("Actual emails sent: 0");
  console.log("PASS: Email approval workflow completed.");
}

main().catch(() => {
  console.error("FAIL: Email approval demonstration failed.");
  process.exitCode = 1;
});
