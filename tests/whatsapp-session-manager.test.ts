import { test } from "node:test";
import assert from "node:assert/strict";

import {
  normalizeWhatsAppUserId,
  getWhatsAppSessionId,
  getWhatsAppSession,
  resetWhatsAppSession,
} from "../src/whatsapp-session-manager";

import {
  updateSession,
  getSession,
  clearSession,
} from "../src/session-memory";

const USER_A = "+12025550101";
const USER_B = "+12025550102";

test("normalizes international phone numbers", () => {
  assert.equal(
    normalizeWhatsAppUserId("+1 (202) 555-0101"),
    "12025550101"
  );
});

test("normalizes WhatsApp JID", () => {
  assert.equal(
    normalizeWhatsAppUserId(
      "12025550101@s.whatsapp.net"
    ),
    "12025550101"
  );
});

test("normalizes c.us WhatsApp identifiers", () => {
  assert.equal(
    normalizeWhatsAppUserId("12025550101@c.us"),
    "12025550101"
  );
});

test("generates consistent session IDs", () => {
  assert.equal(
    getWhatsAppSessionId(USER_A),
    getWhatsAppSessionId(USER_A)
  );
});

test("equivalent identifiers share the same session", () => {
  assert.equal(
    getWhatsAppSessionId(USER_A),
    getWhatsAppSessionId(
      "12025550101@s.whatsapp.net"
    )
  );
});

test("different users receive different session IDs", () => {
  assert.notEqual(
    getWhatsAppSessionId(USER_A),
    getWhatsAppSessionId(USER_B)
  );
});

test("session ID is namespaced and hashed", () => {
  const sessionId = getWhatsAppSessionId(USER_A);

  assert.match(
    sessionId,
    /^whatsapp:[a-f0-9]{64}$/
  );

  assert.equal(
    sessionId.includes("12025550101"),
    false
  );
});

test("rejects empty user identifiers", () => {
  assert.throws(() => getWhatsAppSessionId(""));
});

test("rejects invalid user identifiers", () => {
  for (const invalid of [
    "unknown",
    "123",
    "1234567890123456",
    "12025550101@g.us",
    "12025550101@lid",
  ]) {
    assert.throws(
      () => getWhatsAppSessionId(invalid)
    );
  }
});

test("preserves preferences across messages", () => {
  resetWhatsAppSession(USER_A);

  updateSession(getWhatsAppSessionId(USER_A), {
    city: "Irvine",
    maxPrice: 900000,
    bedrooms: 3,
  });

  const session = getWhatsAppSession(USER_A);

  assert.equal(session.city, "Irvine");
  assert.equal(session.maxPrice, 900000);
  assert.equal(session.bedrooms, 3);

  resetWhatsAppSession(USER_A);
});

test("preserves preferences across identifier formats", () => {
  resetWhatsAppSession(USER_A);

  updateSession(getWhatsAppSessionId(USER_A), {
    city: "Irvine",
    bedrooms: 3,
  });

  const session = getWhatsAppSession(
    "12025550101@s.whatsapp.net"
  );

  assert.equal(session.city, "Irvine");
  assert.equal(session.bedrooms, 3);

  resetWhatsAppSession(USER_A);
});

test("isolates conversations between WhatsApp users", () => {
  resetWhatsAppSession(USER_A);
  resetWhatsAppSession(USER_B);

  updateSession(getWhatsAppSessionId(USER_A), {
    city: "Irvine",
    maxPrice: 900000,
    bedrooms: 3,
  });

  updateSession(getWhatsAppSessionId(USER_B), {
    city: "Pasadena",
    maxPrice: 1500000,
    bedrooms: 4,
  });

  assert.equal(
    getWhatsAppSession(USER_A).city,
    "Irvine"
  );

  assert.equal(
    getWhatsAppSession(USER_B).city,
    "Pasadena"
  );

  assert.equal(
    getWhatsAppSession(USER_A).maxPrice,
    900000
  );

  assert.equal(
    getWhatsAppSession(USER_B).maxPrice,
    1500000
  );

  resetWhatsAppSession(USER_A);
  resetWhatsAppSession(USER_B);
});

test("isolates browser and WhatsApp sessions", () => {
  const browserId = "test-browser-session";

  resetWhatsAppSession(USER_A);
  clearSession(browserId);

  updateSession(browserId, {
    city: "Los Angeles",
  });

  updateSession(getWhatsAppSessionId(USER_A), {
    city: "Irvine",
  });

  assert.equal(
    getSession(browserId).city,
    "Los Angeles"
  );

  assert.equal(
    getWhatsAppSession(USER_A).city,
    "Irvine"
  );

  clearSession(browserId);
  resetWhatsAppSession(USER_A);
});

test("reset clears only the selected user session", () => {
  resetWhatsAppSession(USER_A);
  resetWhatsAppSession(USER_B);

  updateSession(getWhatsAppSessionId(USER_A), {
    city: "Irvine",
    bedrooms: 3,
    page: 2,
  });

  updateSession(getWhatsAppSessionId(USER_B), {
    city: "Pasadena",
  });

  resetWhatsAppSession(USER_A);

  const sessionA = getWhatsAppSession(USER_A);
  const sessionB = getWhatsAppSession(USER_B);

  assert.equal(sessionA.city, undefined);
  assert.equal(sessionA.bedrooms, undefined);
  assert.equal(sessionA.page, 1);
  assert.equal(sessionA.conversationStep, 0);
  assert.equal(sessionB.city, "Pasadena");

  resetWhatsAppSession(USER_A);
  resetWhatsAppSession(USER_B);
});
