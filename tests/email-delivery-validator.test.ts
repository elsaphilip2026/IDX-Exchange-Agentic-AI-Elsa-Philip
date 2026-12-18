import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isEmailAcceptanceConfirmed,
} from "../src/email-delivery-validator";

const RECIPIENT = "buyer@example.com";

test("confirms exact approved recipient acceptance", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      { accepted: [RECIPIENT], rejected: [] },
      RECIPIENT
    ),
    true
  );
});

test("rejects acceptance of a different recipient", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      { accepted: ["other@example.com"], rejected: [] },
      RECIPIENT
    ),
    false
  );
});

test("rejects empty accepted recipient array", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      { accepted: [], rejected: [] },
      RECIPIENT
    ),
    false
  );
});

test("rejects multiple accepted recipients", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      {
        accepted: [RECIPIENT, "other@example.com"],
        rejected: [],
      },
      RECIPIENT
    ),
    false
  );
});

test("rejects nonempty rejected recipient array", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      {
        accepted: [RECIPIENT],
        rejected: ["other@example.com"],
      },
      RECIPIENT
    ),
    false
  );
});

test("rejects missing accepted recipient array", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      { rejected: [] },
      RECIPIENT
    ),
    false
  );
});

test("rejects missing rejected recipient array", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      { accepted: [RECIPIENT] },
      RECIPIENT
    ),
    false
  );
});

test("rejects null transport response", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(null, RECIPIENT),
    false
  );
});

test("rejects undefined transport response", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(undefined, RECIPIENT),
    false
  );
});

test("rejects invalid transport response data types", () => {
  const invalidResponses = [
    true,
    123,
    "accepted",
    [],
    { accepted: RECIPIENT, rejected: [] },
    { accepted: [123], rejected: [] },
    { accepted: [RECIPIENT], rejected: null },
    { accepted: [RECIPIENT], rejected: "" },
    { accepted: [{ address: RECIPIENT }], rejected: [] },
  ];

  for (const response of invalidResponses) {
    assert.equal(
      isEmailAcceptanceConfirmed(response, RECIPIENT),
      false
    );
  }
});

test("rejects recipient case mismatch", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      {
        accepted: ["Buyer@example.com"],
        rejected: [],
      },
      RECIPIENT
    ),
    false
  );
});

test("confirms valid simulated transport acceptance", () => {
  assert.equal(
    isEmailAcceptanceConfirmed(
      {
        accepted: [RECIPIENT],
        rejected: [],
        simulated: true,
      },
      RECIPIENT
    ),
    true
  );
});
