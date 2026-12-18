import { test } from "node:test";
import assert from "node:assert/strict";

import {
  readEmailRuntimeMode,
  readEmailRecipientAllowlist,
  isEmailRecipientAllowed,
  createSimulatedEmailTransport,
  createEmailRuntimeDependencies,
} from "../src/email-runtime-config";

const OWNER_A = `whatsapp:${"a".repeat(64)}`;
const OWNER_B = `whatsapp:${"b".repeat(64)}`;

const RECIPIENT_A = "buyer@example.com";
const RECIPIENT_B = "agent@example.com";

const ALLOWLIST = JSON.stringify({
  [OWNER_A]: [RECIPIENT_A],
  [OWNER_B]: [RECIPIENT_B],
});

test("disables managed email by default", () => {
  assert.equal(readEmailRuntimeMode({}), "disabled");

  assert.equal(
    createEmailRuntimeDependencies({}),
    undefined
  );

  assert.equal(
    createEmailRuntimeDependencies({
      IDX_EMAIL_MODE: "disabled",
    }),
    undefined
  );
});

test("rejects invalid email runtime modes", () => {
  for (const mode of ["enabled", "production", "LIVE", ""]) {
    assert.throws(
      () => createEmailRuntimeDependencies({
        IDX_EMAIL_MODE: mode,
        IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
      }),
      /Invalid email runtime mode/
    );
  }
});

test("recognizes valid email runtime modes", () => {
  for (const mode of ["disabled", "simulated", "live"]) {
    assert.equal(
      readEmailRuntimeMode({
        IDX_EMAIL_MODE: mode,
      }),
      mode
    );
  }

  const dependencies = createEmailRuntimeDependencies({
    IDX_EMAIL_MODE: "simulated",
    IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
  });

  assert.ok(dependencies);
  assert.equal(dependencies.deliveryMode, "simulated");
});

test("rejects enabled modes without recipient authorization", () => {
  for (const mode of ["simulated", "live"]) {
    for (const allowlist of [undefined, "{}"]) {
      assert.throws(
        () => createEmailRuntimeDependencies({
          IDX_EMAIL_MODE: mode,
          IDX_EMAIL_ALLOWED_RECIPIENTS: allowlist,
        }),
        /Email recipient authorization is not configured/
      );
    }
  }
});

test("rejects malformed recipient configuration", () => {
  for (const raw of ["{", "null", "[]", '"invalid"', "123", ""]) {
    assert.throws(
      () => readEmailRecipientAllowlist({
        IDX_EMAIL_ALLOWED_RECIPIENTS: raw,
      }),
      /Invalid email recipient configuration/
    );
  }
});

test("rejects invalid email owner identities", () => {
  const invalidOwners = [
    "",
    "*",
    "unknown-user",
    "1234567890",
    "whatsapp:invalid",
    `whatsapp:${"a".repeat(63)}`,
    `whatsapp:${"g".repeat(64)}`,
  ];

  for (const owner of invalidOwners) {
    assert.throws(
      () => readEmailRecipientAllowlist({
        IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
          [owner]: [RECIPIENT_A],
        }),
      }),
      /Invalid email owner configuration/
    );
  }
});

test("rejects invalid authorized recipient addresses", () => {
  const invalidRecipients = [
    "",
    "*",
    "invalid-email",
    "buyer@",
    "@example.com",
    "buyer@example",
    "buyer@example.com,agent@example.com",
    "buyer@example.com\nBcc: agent@example.com",
    " buyer@example.com",
    "buyer@example.com ",
    `${"a".repeat(250)}@example.com`,
    123,
    null,
  ];

  for (const recipient of invalidRecipients) {
    assert.throws(
      () => readEmailRecipientAllowlist({
        IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
          [OWNER_A]: [recipient],
        }),
      }),
      /Invalid authorized recipient/
    );
  }
});

test("isolates authorized recipients between owners", () => {
  const allowed = readEmailRecipientAllowlist({
    IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
  });

  assert.equal(
    isEmailRecipientAllowed(allowed, OWNER_A, RECIPIENT_A),
    true
  );

  assert.equal(
    isEmailRecipientAllowed(allowed, OWNER_B, RECIPIENT_B),
    true
  );

  assert.equal(
    isEmailRecipientAllowed(allowed, OWNER_A, RECIPIENT_B),
    false
  );

  assert.equal(
    isEmailRecipientAllowed(allowed, OWNER_B, RECIPIENT_A),
    false
  );

  assert.equal(
    isEmailRecipientAllowed(
      allowed,
      `whatsapp:${"c".repeat(64)}`,
      RECIPIENT_A
    ),
    false
  );
});

test("requires exact authorized recipient matching", () => {
  const allowed = readEmailRecipientAllowlist({
    IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
  });

  assert.equal(
    isEmailRecipientAllowed(allowed, OWNER_A, RECIPIENT_A),
    true
  );

  const unauthorized = [
    "BUYER@example.com",
    "buyer@EXAMPLE.COM",
    "buyer+extra@example.com",
    "buyer@example.com ",
    " buyer@example.com",
    "buyer@example.com.evil.com",
    "*@example.com",
    "buyer@example.com\n",
  ];

  for (const recipient of unauthorized) {
    assert.equal(
      isEmailRecipientAllowed(allowed, OWNER_A, recipient),
      false
    );
  }
});

test("enforces email allowlist capacity limits", () => {
  assert.throws(
    () => readEmailRecipientAllowlist({
      IDX_EMAIL_ALLOWED_RECIPIENTS: " ".repeat(65537),
    }),
    /Email allowlist exceeds size limit/
  );

  const owners = Object.fromEntries(
    Array.from({ length: 101 }, (_, i) => [
      `whatsapp:${i.toString(16).padStart(64, "0")}`,
      [RECIPIENT_A],
    ])
  );

  assert.throws(
    () => readEmailRecipientAllowlist({
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify(owners),
    }),
    /Too many email owners/
  );

  const recipients = Array.from(
    { length: 21 },
    (_, i) => `buyer${i}@example.com`
  );

  assert.throws(
    () => readEmailRecipientAllowlist({
      IDX_EMAIL_ALLOWED_RECIPIENTS: JSON.stringify({
        [OWNER_A]: recipients,
      }),
    }),
    /Invalid recipient list/
  );
});

test("provides network-free simulated email delivery", async () => {
  const transport = createSimulatedEmailTransport();

  assert.equal(transport.deliveryMode, "simulated");

  const result = await transport.sendMail({
    to: RECIPIENT_A,
    subject: "Synthetic market report",
    text: "Test content only.",
  });

  assert.deepEqual(result, {
    accepted: [RECIPIENT_A],
    rejected: [],
    simulated: true,
  });
});

test("supports simulation without SMTP credentials", async () => {
  const dependencies = createEmailRuntimeDependencies({
    IDX_EMAIL_MODE: "simulated",
    IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
    EMAIL_SEND_ENABLED: "false",
  });

  assert.ok(dependencies);
  assert.equal(dependencies.deliveryMode, "simulated");

  assert.equal(
    dependencies.isRecipientAllowed(OWNER_A, RECIPIENT_A),
    true
  );

  const transport = dependencies.createTransport();

  assert.equal(transport.deliveryMode, "simulated");

  const result = await transport.sendMail({
    to: RECIPIENT_A,
    subject: "Simulation test",
    text: "No actual email delivery.",
  });

  assert.deepEqual(result, {
    accepted: [RECIPIENT_A],
    rejected: [],
    simulated: true,
  });
});

test("rejects live mode without explicit SMTP enablement", () => {
  for (const enabled of [undefined, "false", "TRUE", "1"]) {
    assert.throws(() =>
      createEmailRuntimeDependencies({
        IDX_EMAIL_MODE: "live",
        IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
        EMAIL_SEND_ENABLED: enabled,
        EMAIL_USER: "sender@example.com",
        EMAIL_PASSWORD: "synthetic-password",
      }),
      /Live email delivery is disabled/
    );
  }
});

test("rejects live mode without SMTP credentials", () => {
  assert.throws(() =>
    createEmailRuntimeDependencies({
      IDX_EMAIL_MODE: "live",
      IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
      EMAIL_SEND_ENABLED: "true",
    }),
    /Email credentials are not configured/
  );
});

test("constructs guarded live transport without sending email", () => {
  const dependencies = createEmailRuntimeDependencies({
    IDX_EMAIL_MODE: "live",
    IDX_EMAIL_ALLOWED_RECIPIENTS: ALLOWLIST,
    EMAIL_SEND_ENABLED: "true",
    EMAIL_USER: "sender@example.com",
    EMAIL_PASSWORD: "synthetic-password",
  });

  assert.ok(dependencies);
  assert.equal(dependencies.deliveryMode, "live");

  assert.equal(
    dependencies.isRecipientAllowed(OWNER_A, RECIPIENT_A),
    true
  );

  assert.equal(
    dependencies.isRecipientAllowed(OWNER_A, RECIPIENT_B),
    false
  );

  const transport = dependencies.createTransport();

  assert.equal(transport.deliveryMode, "live");
  assert.equal(typeof transport.sendMail, "function");
});
