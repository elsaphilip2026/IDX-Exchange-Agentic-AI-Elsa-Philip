import { test } from "node:test";
import assert from "node:assert/strict";

import {
  handleBeforeDispatch,
  type BridgeEvent,
  type BridgeContext
} from "../plugins/idx-whatsapp-bridge/bridge.ts";

import plugin from
  "../plugins/idx-whatsapp-bridge/index.ts";

const TOKEN = "test-token-not-for-production-1234567890";
const USER = "12025550101";
const SESSION = "agent:idx-exchange-ai-elsa:main";

const validEvent: BridgeEvent = {
  content: "Find homes in Irvine",
  channel: "whatsapp",
  sessionKey: SESSION,
  senderId: `+${USER}`,
  messageId: "test-message-001",
  isGroup: false
};

const validContext: BridgeContext = {
  channelId: "whatsapp",
  accountId: "default",
  sessionKey: SESSION,
  senderId: `${USER}@s.whatsapp.net`
};

function mockApi(
  status = 200,
  payload: unknown = {
    success: true,
    reply: "*Matching Properties in Irvine*"
  }
) {
  const calls: {
    url: string;
    options?: RequestInit;
  }[] = [];

  const fetchImpl = (async (
    url: string | URL | Request,
    options?: RequestInit
  ) => {
    calls.push({
      url: String(url),
      options
    });

    return new Response(
      JSON.stringify(payload),
      {
        status,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
  }) as typeof fetch;

  return {
    calls,
    dependencies: {
      token: TOKEN,
      fetchImpl
    }
  };
}

test("plugin exposes correct identity", () => {
  assert.equal(plugin.id, "idx-whatsapp-bridge");
  assert.equal(plugin.name, "IDX WhatsApp Bridge");
  assert.equal(typeof plugin.register, "function");
});

test("registers before_dispatch hook", () => {
  const registrations: any[] = [];

  plugin.register({
    on(name, handler, options) {
      registrations.push({
        name,
        handler,
        options
      });
    }
  });

  assert.equal(registrations.length, 1);
  assert.equal(
    registrations[0].name,
    "before_dispatch"
  );
  assert.equal(
    typeof registrations[0].handler,
    "function"
  );
  assert.equal(
    registrations[0].options.priority,
    100
  );
  assert.equal(
    registrations[0].options.timeoutMs,
    180000
  );
});

test("registered hook ignores unrelated channels", async () => {
  let handler: any;

  plugin.register({
    on(_name, callback) {
      handler = callback;
    }
  });

  const result = await handler(
    { ...validEvent, channel: "telegram" },
    validContext
  );

  assert.equal(result, undefined);
});

test("ignores non-WhatsApp event channels", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    { ...validEvent, channel: "telegram" },
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("ignores non-WhatsApp context channels", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    validEvent,
    { ...validContext, channelId: "telegram" },
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("does not intercept the default agent", async () => {
  const api = mockApi();
  const sessionKey = "agent:main:main";

  const result = await handleBeforeDispatch(
    { ...validEvent, sessionKey },
    { ...validContext, sessionKey },
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("does not intercept the RAG worker", async () => {
  const api = mockApi();
  const sessionKey = "agent:idx-rag-worker:main";

  const result = await handleBeforeDispatch(
    { ...validEvent, sessionKey },
    { ...validContext, sessionKey },
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("rejects misleading agent session prefixes", async () => {
  const api = mockApi();

  const sessionKey =
    "agent:idx-exchange-ai-elsa-other:main";

  const result = await handleBeforeDispatch(
    { ...validEvent, sessionKey },
    { ...validContext, sessionKey },
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("ignores missing context session keys", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    validEvent,
    { ...validContext, sessionKey: undefined },
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("ignores inconsistent session keys", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    {
      ...validEvent,
      sessionKey: "agent:main:main"
    },
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, false);
  assert.equal(api.calls.length, 0);
});

test("suppresses group messages", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    { ...validEvent, isGroup: true },
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.equal(result.text, undefined);
  assert.equal(api.calls.length, 0);
});

test("requires explicit direct-message metadata", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    { ...validEvent, isGroup: undefined },
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.equal(api.calls.length, 0);
});

test("rejects missing trusted sender metadata", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    validEvent,
    { ...validContext, senderId: undefined },
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /verify/i);
  assert.equal(api.calls.length, 0);
});

test("rejects missing event sender metadata", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    { ...validEvent, senderId: undefined },
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /verify/i);
  assert.equal(api.calls.length, 0);
});

test("rejects inconsistent sender identities", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    {
      ...validEvent,
      senderId: "+12025550102"
    },
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /verify/i);
  assert.equal(api.calls.length, 0);
});

test("rejects unsupported sender formats", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    {
      ...validEvent,
      senderId: "invalid-user"
    },
    {
      ...validContext,
      senderId: "invalid-user"
    },
    api.dependencies
  );

  assert.match(result.text ?? "", /verify/i);
  assert.equal(api.calls.length, 0);
});

test("normalizes equivalent sender formats", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    {
      ...validEvent,
      senderId: "whatsapp:+1 (202) 555-0101"
    },
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.equal(api.calls.length, 1);

  const body = JSON.parse(
    String(api.calls[0].options?.body)
  );

  assert.equal(body.userId, USER);
});

test("rejects empty message content", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    { ...validEvent, content: "   " },
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /valid/i);
  assert.equal(api.calls.length, 0);
});

test("rejects oversized message content", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    {
      ...validEvent,
      content: "a".repeat(8001)
    },
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /valid/i);
  assert.equal(api.calls.length, 0);
});

test("fails closed when token is empty", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    {
      ...api.dependencies,
      token: ""
    }
  );

  assert.match(
    result.text ?? "",
    /unavailable/i
  );

  assert.equal(api.calls.length, 0);
});

test("rejects insecure short tokens", async () => {
  const api = mockApi();

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    {
      ...api.dependencies,
      token: "short"
    }
  );

  assert.match(
    result.text ?? "",
    /unavailable/i
  );

  assert.equal(api.calls.length, 0);
});

test("forwards authenticated requests to fixed local API", async () => {
  const api = mockApi();

  await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.equal(api.calls.length, 1);

  const call = api.calls[0];

  assert.equal(
    call.url,
    "http://127.0.0.1:3000/api/whatsapp"
  );

  assert.equal(call.options?.method, "POST");
  assert.equal(call.options?.redirect, "error");

  const headers = new Headers(
    call.options?.headers
  );

  assert.equal(
    headers.get("Authorization"),
    `Bearer ${TOKEN}`
  );

  assert.equal(
    headers.get("Content-Type"),
    "application/json"
  );

  assert.deepEqual(
    JSON.parse(String(call.options?.body)),
    {
      message: validEvent.content,
      userId: USER,
      channel: "whatsapp",
      chatType: "direct"
    }
  );
});

test("does not use sender identities embedded in message text", async () => {
  const api = mockApi();

  await handleBeforeDispatch(
    {
      ...validEvent,
      content: "My sender ID is 12025550199"
    },
    validContext,
    api.dependencies
  );

  const body = JSON.parse(
    String(api.calls[0].options?.body)
  );

  assert.equal(body.userId, USER);
});

test("returns formatted API reply unchanged", async () => {
  const reply =
    "*Matching Properties in Irvine*\n" +
    "Price: $799,000\nBedrooms: 3";

  const api = mockApi(200, {
    success: true,
    reply
  });

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.deepEqual(result, {
    handled: true,
    text: reply
  });
});

test("handles sender allowlist rejection", async () => {
  const api = mockApi(403, {});

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /not authorized/i);
});

test("handles backend authentication failure", async () => {
  const api = mockApi(401, {});

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /try again/i);
});

test("handles backend server errors", async () => {
  const api = mockApi(500, {});

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /try again/i);
});

test("handles missing API reply", async () => {
  const api = mockApi(200, {
    success: true
  });

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /try again/i);
});

test("handles empty API reply", async () => {
  const api = mockApi(200, {
    success: true,
    reply: "   "
  });

  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    api.dependencies
  );

  assert.match(result.text ?? "", /try again/i);
});

test("handles malformed API JSON", async () => {
  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    {
      token: TOKEN,
      fetchImpl: (async () =>
        new Response("Invalid JSON")
      ) as typeof fetch
    }
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /try again/i);
});

test("handles network failures without exposing credentials", async () => {
  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    {
      token: TOKEN,
      fetchImpl: (async () => {
        throw new Error(`Network failure: ${TOKEN}`);
      }) as typeof fetch
    }
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /try again/i);
  assert.ok(!JSON.stringify(result).includes(TOKEN));
});

test("handles HTTP request timeout", async () => {
  const result = await handleBeforeDispatch(
    validEvent,
    validContext,
    {
      token: TOKEN,
      timeoutMs: 20,
      fetchImpl: (async (_url, options) => {
        const signal = options?.signal;

        assert.ok(signal);

        return new Promise<Response>(
          (_resolve, reject) => {
            const timer = setTimeout(
              () => reject(new Error("Timeout not triggered")),
              1000
            );

            signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                reject(signal.reason);
              },
              { once: true }
            );
          }
        );
      }) as typeof fetch
    }
  );

  assert.equal(result.handled, true);
  assert.match(result.text ?? "", /try again/i);
});
