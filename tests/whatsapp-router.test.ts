import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { whatsappRouter } from "../src/whatsapp-router";

const TEST_TOKEN = "test-token-not-for-production-1234567890";
const USER_A = "12025550101";
const USER_B = "12025550102";

const originalToken =
  process.env.IDX_WHATSAPP_API_TOKEN;

const originalAllowedUsers =
  process.env.IDX_WHATSAPP_ALLOWED_USERS;

let server: Server;
let baseUrl: string;

const validBody = {
  message: "Reset",
  userId: USER_A,
  channel: "whatsapp",
  chatType: "direct",
};

before(async () => {
  process.env.IDX_WHATSAPP_API_TOKEN = TEST_TOKEN;
  process.env.IDX_WHATSAPP_ALLOWED_USERS = USER_A;

  const app = express();

  app.use(express.json());
  app.use("/api/whatsapp", whatsappRouter);

  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", resolve);
    server.once("error", reject);
  });

  const address = server.address() as AddressInfo;

  baseUrl =
    `http://127.0.0.1:${address.port}/api/whatsapp`;
});

after(async () => {
  if (originalToken === undefined) {
    delete process.env.IDX_WHATSAPP_API_TOKEN;
  } else {
    process.env.IDX_WHATSAPP_API_TOKEN = originalToken;
  }

  if (originalAllowedUsers === undefined) {
    delete process.env.IDX_WHATSAPP_ALLOWED_USERS;
  } else {
    process.env.IDX_WHATSAPP_ALLOWED_USERS =
      originalAllowedUsers;
  }

  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close(error => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

async function request(
  body: Record<string, unknown> = validBody,
  token: string | null = TEST_TOKEN
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(baseUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  return {
    status: response.status,
    body: await response.json(),
  };
}

test("rejects requests when API token is not configured", async () => {
  delete process.env.IDX_WHATSAPP_API_TOKEN;

  try {
    const result = await request();

    assert.equal(result.status, 503);
    assert.equal(
      result.body.route,
      "whatsapp-unavailable"
    );
  } finally {
    process.env.IDX_WHATSAPP_API_TOKEN = TEST_TOKEN;
  }
});

test("rejects insecure short API token configuration", async () => {
  process.env.IDX_WHATSAPP_API_TOKEN = "short";

  try {
    const result = await request(validBody, "short");

    assert.equal(result.status, 503);
  } finally {
    process.env.IDX_WHATSAPP_API_TOKEN = TEST_TOKEN;
  }
});

test("rejects missing authorization", async () => {
  const result = await request(validBody, null);

  assert.equal(result.status, 401);
  assert.equal(result.body.route, "unauthorized");
});

test("rejects incorrect API token", async () => {
  const result = await request(
    validBody,
    "incorrect-token"
  );

  assert.equal(result.status, 401);
});

test("rejects incorrect token of matching length", async () => {
  const result = await request(
    validBody,
    "x".repeat(TEST_TOKEN.length)
  );

  assert.equal(result.status, 401);
});

test("rejects non-WhatsApp channels", async () => {
  const result = await request({
    ...validBody,
    channel: "telegram",
  });

  assert.equal(result.status, 400);
  assert.equal(
    result.body.route,
    "unsupported-channel"
  );
});

test("rejects WhatsApp group messages", async () => {
  const result = await request({
    ...validBody,
    chatType: "group",
  });

  assert.equal(result.status, 400);
  assert.equal(
    result.body.route,
    "unsupported-channel"
  );
});

test("rejects missing channel metadata", async () => {
  const result = await request({
    message: "Reset",
    userId: USER_A,
  });

  assert.equal(result.status, 400);
});

test("rejects empty messages", async () => {
  const result = await request({
    ...validBody,
    message: "",
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.route, "invalid-message");
});

test("rejects whitespace-only messages", async () => {
  const result = await request({
    ...validBody,
    message: "   ",
  });

  assert.equal(result.status, 400);
});

test("rejects non-string messages", async () => {
  const result = await request({
    ...validBody,
    message: 12345,
  });

  assert.equal(result.status, 400);
});

test("rejects oversized messages", async () => {
  const result = await request({
    ...validBody,
    message: "a".repeat(8001),
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.route, "invalid-message");
});

test("rejects missing sender identifiers", async () => {
  const result = await request({
    ...validBody,
    userId: undefined,
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.route, "invalid-sender");
});

test("rejects non-string sender identifiers", async () => {
  const result = await request({
    ...validBody,
    userId: 12025550101,
  });

  assert.equal(result.status, 400);
});

test("rejects invalid sender identifiers", async () => {
  const result = await request({
    ...validBody,
    userId: "invalid-user",
  });

  assert.equal(result.status, 400);
  assert.equal(result.body.route, "invalid-sender");
});

test("rejects senders outside the allowlist", async () => {
  const result = await request({
    ...validBody,
    userId: USER_B,
  });

  assert.equal(result.status, 403);
  assert.equal(
    result.body.route,
    "sender-not-allowed"
  );
});

test("rejects all senders when allowlist is empty", async () => {
  process.env.IDX_WHATSAPP_ALLOWED_USERS = "";

  try {
    const result = await request();

    assert.equal(result.status, 403);
  } finally {
    process.env.IDX_WHATSAPP_ALLOWED_USERS = USER_A;
  }
});

test("accepts authenticated allowlisted sender", async () => {
  const result = await request();

  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
  assert.equal(result.body.route, "session-reset");
  assert.equal(typeof result.body.reply, "string");
});

test("accepts equivalent international phone format", async () => {
  const result = await request({
    ...validBody,
    userId: "+1 (202) 555-0101",
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
});

test("accepts supported WhatsApp JID format", async () => {
  const result = await request({
    ...validBody,
    userId: `${USER_A}@s.whatsapp.net`,
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.success, true);
});

test("returns response metadata without exposing credentials", async () => {
  const result = await request();

  assert.equal(result.status, 200);
  assert.equal(
    typeof result.body.executionTimeMs,
    "number"
  );

  const serialized = JSON.stringify(result.body);

  assert.ok(!serialized.includes(TEST_TOKEN));
  assert.ok(!serialized.includes(USER_A));
});

test("rejects empty request bodies", async () => {
  const result = await request({});

  assert.equal(result.status, 400);
});
