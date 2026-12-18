import { test } from "node:test";
import assert from "node:assert/strict";
import { onWhatsAppMessage } from "../src/whatsapp-handler";
import { getWhatsAppSessionId } from "../src/whatsapp-session-manager";

const USER = "15550001234";
const OWNER = getWhatsAppSessionId(USER);
const RECIPIENT = "buyer@example.com";

async function withEmailEnvironment(
  values: Record<string, string | undefined>,
  action: () => Promise<void>
) {
  const previous = new Map<string, string | undefined>();

  for (const [key, value] of Object.entries(values)) {
    previous.set(key, process.env[key]);

    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }

  try {
    await action();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test("default WhatsApp runtime blocks approval when email mode is unset", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: undefined,
      IDX_EMAIL_ALLOWED_RECIPIENTS: undefined,
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-workflow-unavailable");
      assert.match(result.reply, /No email has been sent/);
    }
  );
});

test("default WhatsApp runtime blocks approval in disabled mode", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "disabled",
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER]: [RECIPIENT],
      }),
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-workflow-unavailable");
      assert.match(result.reply, /No email has been sent/);
    }
  );
});

test("default WhatsApp runtime fails safely with invalid email mode", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "invalid-mode",
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER]: [RECIPIENT],
      }),
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-workflow-unavailable");
      assert.match(result.reply, /No email has been sent/);
    }
  );
});

test("default WhatsApp runtime blocks missing recipient authorization", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "simulated",
      IDX_EMAIL_ALLOWED_RECIPIENTS: undefined,
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-workflow-unavailable");
      assert.match(result.reply, /No email has been sent/);
    }
  );
});

test("default WhatsApp runtime blocks malformed recipient authorization", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "simulated",
      IDX_EMAIL_ALLOWED_RECIPIENTS: "{invalid-json",
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-workflow-unavailable");
      assert.match(result.reply, /No email has been sent/);
    }
  );
});

test("default WhatsApp runtime activates simulated email workflow", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "simulated",
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER]: [RECIPIENT],
      }),
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage("APPROVE", USER);

      assert.equal(result.success, false);
      assert.equal(result.route, "email-invalid-confirmation");
      assert.equal(result.intent, "email");
    }
  );
});

test("default WhatsApp runtime rejects unauthorized email recipients", async () => {
  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "simulated",
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER]: [RECIPIENT],
      }),
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const result = await onWhatsAppMessage(
        "Draft an email with the Irvine market report to unauthorized@example.com",
        USER
      );

      assert.equal(result.success, false);
      assert.equal(result.route, "email-recipient-not-authorized");
      assert.equal(result.intent, "email");
    }
  );
});

test("default WhatsApp runtime approves and delivers a simulated email", async () => {
  const { createEmailDraft, getEmailDraft } =
    await import("../src/email-draft-manager");

  await withEmailEnvironment(
    {
      IDX_EMAIL_MODE: "simulated",
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER]: [RECIPIENT],
      }),
      EMAIL_SEND_ENABLED: "false",
    },
    async () => {
      const draft = createEmailDraft({
        ownerId: OWNER,
        to: RECIPIENT,
        subject: "Synthetic Irvine Market Report",
        body: "Synthetic report for integration testing only.",
        workflow: "market-report",
        origin: "conversational-email",
        deliveryMode: "simulated",
      });

      assert.equal(draft.status, "pending_approval");

      const approval =
        `APPROVE ${draft.id} ${draft.contentHash}`;

      const result = await onWhatsAppMessage(approval, USER);

      assert.equal(result.success, true);
      assert.equal(result.route, "email-simulated");
      assert.match(result.reply, /No actual email was sent/);

      const stored = getEmailDraft(draft.id, OWNER);

      assert.equal(stored?.status, "sent");
      assert.ok(stored?.sentAt);

      const duplicate = await onWhatsAppMessage(approval, USER);

      assert.equal(duplicate.success, false);
      assert.equal(duplicate.route, "email-approval-rejected");
    }
  );
});
