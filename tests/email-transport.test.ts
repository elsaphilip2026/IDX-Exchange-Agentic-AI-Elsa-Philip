import { test } from "node:test";
import assert from "node:assert/strict";

import {
  readEmailTransportConfig,
  validateEmailTransportConfig,
  createSecureEmailTransport,
} from "../src/email-transport";

const VALID_ENV = {
  EMAIL_SEND_ENABLED: "true",
  EMAIL_USER: "sender@example.com",
  EMAIL_PASSWORD: "fake-test-password",
};

test("live email delivery is disabled by default", () => {
  const config = readEmailTransportConfig({});

  assert.equal(config.enabled, false);
  assert.equal(config.user, "");
  assert.equal(config.password, "");
});

test("live delivery requires exact true flag", () => {
  for (const value of ["TRUE", "1", "yes", "false", ""]) {
    const config = readEmailTransportConfig({
      EMAIL_SEND_ENABLED: value,
    });

    assert.equal(config.enabled, false);
  }
});

test("explicit true flag enables transport configuration", () => {
  const config = readEmailTransportConfig(VALID_ENV);

  assert.equal(config.enabled, true);
});

test("credentials are loaded from supplied environment", () => {
  const config = readEmailTransportConfig(VALID_ENV);

  assert.equal(config.user, "sender@example.com");
  assert.equal(config.password, "fake-test-password");
});

test("sender address whitespace is trimmed", () => {
  const config = readEmailTransportConfig({
    ...VALID_ENV,
    EMAIL_USER: " sender@example.com ",
  });

  assert.equal(config.user, "sender@example.com");
});

test("disabled transport rejects initialization", () => {
  assert.throws(
    () => createSecureEmailTransport({}),
    /delivery is disabled/i
  );
});

test("credentials alone cannot enable delivery", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_SEND_ENABLED: "false",
    }),
    /delivery is disabled/i
  );
});

test("enabled transport rejects missing sender", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_USER: "",
    }),
    /credentials are not configured/i
  );
});

test("enabled transport rejects missing password", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_PASSWORD: "",
    }),
    /credentials are not configured/i
  );
});

test("enabled transport rejects blank password", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_PASSWORD: "   ",
    }),
    /credentials are not configured/i
  );
});

test("transport rejects invalid sender address", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_USER: "invalid-address",
    }),
    /invalid email sender/i
  );
});

test("transport rejects multiple sender addresses", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_USER: "a@example.com,b@example.com",
    }),
    /invalid email sender/i
  );
});

test("transport rejects sender header injection", () => {
  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_USER: "sender@example.com\r\nBcc: other@example.com",
    }),
    /invalid email sender/i
  );
});

test("valid configuration passes validation", () => {
  assert.doesNotThrow(() =>
    validateEmailTransportConfig(
      readEmailTransportConfig(VALID_ENV)
    )
  );
});

test("transport initializes without sending email", () => {
  const transport = createSecureEmailTransport(VALID_ENV);

  assert.equal(typeof transport.sendMail, "function");
});

test("configuration errors do not expose passwords", () => {
  const secret = "fake-sensitive-test-password";

  assert.throws(
    () => createSecureEmailTransport({
      ...VALID_ENV,
      EMAIL_USER: "invalid",
      EMAIL_PASSWORD: secret,
    }),
    (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.ok(!error.message.includes(secret));
      return true;
    }
  );
});
