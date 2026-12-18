import { test } from "node:test";
import assert from "node:assert/strict";

import {
  onWhatsAppMessage,
  type WhatsAppHandlerDependencies,
} from "../src/whatsapp-handler";

import { formatForWhatsApp } from "../src/whatsapp-formatter";
import { getWhatsAppSessionId } from "../src/whatsapp-session-manager";
import type { OrchestratorResult } from "../src/orchestrator";

const USER_A = "+12025550101";
const USER_B = "+12025550102";

function makeResult(
  overrides: Partial<OrchestratorResult> = {}
): OrchestratorResult {
  return {
    intent: "search",
    agents: ["search"],
    route: "property-search",
    reply: "🏠 Matching Properties in Irvine",
    results: [],
    executionTimeMs: 10,
    ...overrides,
  };
}

function makeDependencies(
  overrides: Partial<WhatsAppHandlerDependencies> = {}
): WhatsAppHandlerDependencies {
  return {
    orchestrate: async () => makeResult(),
    formatResponse: formatForWhatsApp,
    ...overrides,
  };
}

test("processes a valid WhatsApp message", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies()
  );

  assert.equal(result.success, true);
  assert.equal(result.route, "property-search");
  assert.equal(result.intent, "search");
  assert.deepEqual(result.agents, ["search"]);
  assert.equal(
    result.reply,
    "*🏠 Matching Properties in Irvine*"
  );
});

test("rejects empty messages", async () => {
  const result = await onWhatsAppMessage(
    "",
    USER_A,
    makeDependencies()
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "invalid-message");
});

test("rejects whitespace-only messages", async () => {
  const result = await onWhatsAppMessage(
    "   ",
    USER_A,
    makeDependencies()
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "invalid-message");
});

test("rejects invalid sender identifiers", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    "invalid-user",
    makeDependencies()
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "invalid-sender");
});

test("does not execute orchestrator for invalid messages", async () => {
  let called = false;

  const dependencies = makeDependencies({
    orchestrate: async () => {
      called = true;
      return makeResult();
    },
  });

  await onWhatsAppMessage("", USER_A, dependencies);

  assert.equal(called, false);
});

test("passes trimmed message to orchestrator", async () => {
  let receivedMessage = "";

  const dependencies = makeDependencies({
    orchestrate: async (message) => {
      receivedMessage = message;
      return makeResult();
    },
  });

  await onWhatsAppMessage(
    "  Find homes in Irvine  ",
    USER_A,
    dependencies
  );

  assert.equal(
    receivedMessage,
    "Find homes in Irvine"
  );
});

test("passes hashed session ID to orchestrator", async () => {
  let receivedId = "";

  const dependencies = makeDependencies({
    orchestrate: async (_, sessionId) => {
      receivedId = sessionId;
      return makeResult();
    },
  });

  await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    dependencies
  );

  assert.equal(
    receivedId,
    getWhatsAppSessionId(USER_A)
  );
});

test("preserves session ID across follow-up messages", async () => {
  const sessionIds: string[] = [];

  const dependencies = makeDependencies({
    orchestrate: async (_, sessionId) => {
      sessionIds.push(sessionId);
      return makeResult();
    },
  });

  await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    dependencies
  );

  await onWhatsAppMessage(
    "Under $900k",
    USER_A,
    dependencies
  );

  assert.equal(sessionIds.length, 2);
  assert.equal(sessionIds[0], sessionIds[1]);
});

test("isolates different WhatsApp users", async () => {
  const sessionIds: string[] = [];

  const dependencies = makeDependencies({
    orchestrate: async (_, sessionId) => {
      sessionIds.push(sessionId);
      return makeResult();
    },
  });

  await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    dependencies
  );

  await onWhatsAppMessage(
    "Find homes in Pasadena",
    USER_B,
    dependencies
  );

  assert.notEqual(sessionIds[0], sessionIds[1]);
});

test("supports all five specialized agents", async () => {
  const agents = [
    "search",
    "market",
    "recommend",
    "knowledge",
    "email",
  ] as const;

  for (const agent of agents) {
    const result = await onWhatsAppMessage(
      "Test agent request",
      USER_A,
      makeDependencies({
        orchestrate: async () =>
          makeResult({
            intent: agent,
            agents: [agent],
            reply: `Response from ${agent}`,
          }),
      })
    );

    assert.equal(result.success, true);
    assert.equal(result.intent, agent);
    assert.deepEqual(result.agents, [agent]);
  }
});

test("supports mixed-intent responses", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine and explain market trends",
    USER_A,
    makeDependencies({
      orchestrate: async () =>
        makeResult({
          intent: "mixed",
          agents: ["search", "market"],
          route: "multi-agent-orchestrator",
          reply: [
            "COMBINED REAL ESTATE REPORT",
            "1. PROPERTY SEARCH RESULTS",
            "Matching properties in Irvine.",
            "2. MARKET ANALYSIS",
            "Historical market statistics.",
          ].join("\n"),
        }),
    })
  );

  assert.equal(result.success, true);
  assert.equal(result.intent, "mixed");
  assert.equal(result.route, "multi-agent-orchestrator");
  assert.deepEqual(result.agents, ["search", "market"]);
  assert.ok(result.reply.includes("*1. PROPERTY SEARCH RESULTS*"));
  assert.ok(result.reply.includes("*2. MARKET ANALYSIS*"));
});

test("supports session reset responses", async () => {
  const result = await onWhatsAppMessage(
    "Reset",
    USER_A,
    makeDependencies({
      orchestrate: async () =>
        makeResult({
          intent: "unknown",
          agents: [],
          route: "session-reset",
          reply: "Your previous search has been cleared.",
        }),
    })
  );

  assert.equal(result.success, true);
  assert.equal(result.route, "session-reset");
});

test("calls typing indicator before orchestration", async () => {
  const events: string[] = [];

  const dependencies = makeDependencies({
    sendTypingIndicator: async (userId) => {
      assert.equal(userId, USER_A);
      events.push("typing");
    },
    orchestrate: async () => {
      events.push("orchestrate");
      return makeResult();
    },
  });

  await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    dependencies
  );

  assert.deepEqual(events, ["typing", "orchestrate"]);
});

test("continues when typing indicator fails", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies({
      sendTypingIndicator: async () => {
        throw new Error("Typing unavailable");
      },
    })
  );

  assert.equal(result.success, true);
});

test("handles orchestrator exceptions safely", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies({
      orchestrate: async () => {
        throw new Error("Internal database error");
      },
    })
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "whatsapp-error");
  assert.equal(
    result.reply,
    "Sorry, I hit an issue. Please try again."
  );

  assert.ok(!result.reply.includes("database"));
});

test("handles formatter exceptions safely", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies({
      formatResponse: () => {
        throw new Error("Formatting failed");
      },
    })
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "whatsapp-error");
});

test("reports failure when all agents fail", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies({
      orchestrate: async () =>
        makeResult({
          route: "agent-error",
          reply: "Property search is temporarily unavailable.",
          results: [{
            agent: "search",
            route: "agent-error",
            reply: "Property search is temporarily unavailable.",
            count: 0,
          }],
        }),
    })
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "agent-error");
});

test("preserves partially successful mixed responses", async () => {
  const result = await onWhatsAppMessage(
    "Find homes and show market statistics",
    USER_A,
    makeDependencies({
      orchestrate: async () =>
        makeResult({
          intent: "mixed",
          agents: ["search", "market"],
          route: "multi-agent-orchestrator",
          reply: "Properties found.\nMarket data unavailable.",
          results: [
            {
              agent: "search",
              route: "property-search",
              reply: "Properties found.",
              count: 5,
            },
            {
              agent: "market",
              route: "agent-error",
              reply: "Market data unavailable.",
              count: 0,
            },
          ],
        }),
    })
  );

  assert.equal(result.success, true);
  assert.ok(result.reply.includes("Properties found."));
  assert.ok(result.reply.includes("Market data unavailable."));
});

test("serializes concurrent messages from the same user", async () => {
  const events: string[] = [];

  const dependencies = makeDependencies({
    orchestrate: async (message) => {
      events.push(`start:${message}`);

      await new Promise(resolve => setTimeout(resolve, 20));

      events.push(`end:${message}`);

      return makeResult();
    },
  });

  await Promise.all([
    onWhatsAppMessage("First", USER_A, dependencies),
    onWhatsAppMessage("Second", USER_A, dependencies),
  ]);

  assert.deepEqual(events, [
    "start:First",
    "end:First",
    "start:Second",
    "end:Second",
  ]);
});

test("allows different users to execute concurrently", async () => {
  let active = 0;
  let maximumActive = 0;

  const dependencies = makeDependencies({
    orchestrate: async () => {
      active++;
      maximumActive = Math.max(maximumActive, active);

      await new Promise(resolve => setTimeout(resolve, 20));

      active--;
      return makeResult();
    },
  });

  await Promise.all([
    onWhatsAppMessage("First", USER_A, dependencies),
    onWhatsAppMessage("Second", USER_B, dependencies),
  ]);

  assert.equal(maximumActive, 2);
});

test("releases message queue after an exception", async () => {
  const events: string[] = [];

  const dependencies = makeDependencies({
    orchestrate: async (message) => {
      events.push(message);

      if (message === "First") {
        throw new Error("Simulated failure");
      }

      return makeResult();
    },
  });

  const [first, second] = await Promise.all([
    onWhatsAppMessage("First", USER_A, dependencies),
    onWhatsAppMessage("Second", USER_A, dependencies),
  ]);

  assert.equal(first.success, false);
  assert.equal(second.success, true);
  assert.deepEqual(events, ["First", "Second"]);
});

test("returns execution time", async () => {
  const result = await onWhatsAppMessage(
    "Find homes in Irvine",
    USER_A,
    makeDependencies()
  );

  assert.equal(typeof result.executionTimeMs, "number");
  assert.ok(result.executionTimeMs >= 0);
});

const EMAIL_RECIPIENT = "buyer@example.com";
const EMAIL_SUBJECT = "Housing Market Summary - Irvine";
const EMAIL_BODY = "MARKET OVERVIEW\n\nSynthetic market report.";

const EMAIL_REQUEST =
  `Draft an email with the Irvine market report to ${EMAIL_RECIPIENT}`;

function makeEmailResult(): OrchestratorResult {
  return makeResult({
    intent: "email",
    agents: ["email"],
    route: "email-draft",
    reply: EMAIL_BODY,
    results: [{
      agent: "email",
      route: "email-draft",
      reply: EMAIL_BODY,
      count: 10,
      data: {
        subject: EMAIL_SUBJECT,
        body: EMAIL_BODY,
      },
    }],
  });
}

function makeEmailDependencies() {
  const sent: Array<{
    to: string;
    subject: string;
    text: string;
  }> = [];

  const dependencies = makeDependencies({
    orchestrate: async () => makeEmailResult(),
    emailWorkflow: {
      isRecipientAllowed: (owner, recipient) =>
        owner === getWhatsAppSessionId(USER_A) &&
        recipient === EMAIL_RECIPIENT,
      createTransport: () => ({
        deliveryMode: "simulated",
        async sendMail(message) {
          sent.push(message);
          return { accepted: [message.to], rejected: [] };
        },
      }),
      deliveryMode: "simulated",
    },
  });

  return { dependencies, sent };
}

function extractEmailApproval(reply: string): string {
  const match = reply.match(
    /APPROVE ([0-9a-f-]{36}) ([0-9a-f]{64})/
  );

  assert.ok(match);
  return match[0];
}

test("creates a managed email draft through WhatsApp", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  const result = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  assert.equal(result.success, true);
  assert.equal(result.route, "email-pending-approval");
  assert.equal(result.intent, "email");
  assert.deepEqual(result.agents, ["email"]);
  assert.ok(result.reply.includes(EMAIL_RECIPIENT));
  assert.ok(result.reply.includes(EMAIL_SUBJECT));
  assert.ok(result.reply.includes(EMAIL_BODY));
  assert.ok(extractEmailApproval(result.reply));
  assert.equal(sent.length, 0);
});

test("preserves managed email preview without formatter changes", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  let formatterCalls = 0;

  dependencies.formatResponse = () => {
    formatterCalls++;
    return "Modified response";
  };

  const result = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  assert.equal(result.success, true);
  assert.equal(formatterCalls, 0);
  assert.ok(result.reply.includes(EMAIL_BODY));
  assert.equal(sent.length, 0);
});

test("approves and simulates email delivery through WhatsApp", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  const draft = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  assert.equal(draft.success, true);
  assert.equal(sent.length, 0);

  const approval = extractEmailApproval(draft.reply);

  const result = await onWhatsAppMessage(
    approval, USER_A, dependencies
  );

  assert.equal(result.success, true);
  assert.equal(result.route, "email-simulated");
  assert.ok(result.reply.includes("No actual email was sent"));
  assert.equal(sent.length, 1);

  assert.deepEqual(sent[0], {
    to: EMAIL_RECIPIENT,
    subject: EMAIL_SUBJECT,
    text: EMAIL_BODY,
  });
});

test("rejects email approval from another WhatsApp user", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  const draft = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  assert.equal(draft.success, true);

  const approval = extractEmailApproval(draft.reply);

  const result = await onWhatsAppMessage(
    approval, USER_B, dependencies
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "email-approval-rejected");
  assert.equal(sent.length, 0);

  const ownerResult = await onWhatsAppMessage(
    approval, USER_A, dependencies
  );

  assert.equal(ownerResult.success, true);
  assert.equal(sent.length, 1);
});

test("prevents duplicate email approval through WhatsApp", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  const draft = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  const approval = extractEmailApproval(draft.reply);

  const first = await onWhatsAppMessage(
    approval, USER_A, dependencies
  );

  const second = await onWhatsAppMessage(
    approval, USER_A, dependencies
  );

  assert.equal(first.success, true);
  assert.equal(second.success, false);
  assert.equal(second.route, "email-approval-rejected");
  assert.equal(sent.length, 1);
});

test("cancels a rejected email draft through WhatsApp", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  const draft = await onWhatsAppMessage(
    EMAIL_REQUEST, USER_A, dependencies
  );

  const approval = extractEmailApproval(draft.reply);
  const rejection = approval.replace(/^APPROVE /, "REJECT ");

  const result = await onWhatsAppMessage(
    rejection, USER_A, dependencies
  );

  assert.equal(result.success, true);
  assert.equal(result.route, "email-cancelled");
  assert.equal(sent.length, 0);

  const laterApproval = await onWhatsAppMessage(
    approval, USER_A, dependencies
  );

  assert.equal(laterApproval.success, false);
  assert.equal(laterApproval.route, "email-approval-rejected");
  assert.equal(sent.length, 0);
});

test("preserves property search when email workflow is enabled", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  let orchestrationCalls = 0;

  dependencies.orchestrate = async () => {
    orchestrationCalls++;
    return makeResult();
  };

  const result = await onWhatsAppMessage(
    "Find homes in Irvine", USER_A, dependencies
  );

  assert.equal(result.success, true);
  assert.equal(result.intent, "search");
  assert.equal(orchestrationCalls, 1);
  assert.equal(sent.length, 0);
});

test("rejects unauthorized email recipients through WhatsApp", async () => {
  const { dependencies, sent } = makeEmailDependencies();

  let orchestrationCalls = 0;

  dependencies.orchestrate = async () => {
    orchestrationCalls++;
    return makeEmailResult();
  };

  const result = await onWhatsAppMessage(
    "Draft an email with the Irvine market report to unauthorized@example.com",
    USER_A,
    dependencies
  );

  assert.equal(result.success, false);
  assert.equal(result.route, "email-recipient-not-authorized");
  assert.equal(orchestrationCalls, 0);
  assert.equal(sent.length, 0);
});

test("blocks approval commands when managed email is unavailable", async () => {
  let calls = 0;

  const dependencies = makeDependencies({
    emailWorkflow: undefined,
    orchestrate: async () => {
      calls++;
      return makeResult();
    },
  });

  const commands = [
    "APPROVE",
    "REJECT",
    "approve invalid-draft",
    "reject invalid-draft",
    "  APPROVE invalid-draft  ",
  ];

  for (const command of commands) {
    const result = await onWhatsAppMessage(
      command,
      USER_A,
      dependencies
    );

    assert.equal(result.success, false);
    assert.equal(result.route, "email-workflow-unavailable");
    assert.equal(result.intent, "email");
    assert.match(result.reply, /No email has been sent/);
  }

  assert.equal(calls, 0);
});

test("preserves ordinary orchestration when managed email is unavailable", async () => {
  const received: string[] = [];

  const dependencies = makeDependencies({
    emailWorkflow: undefined,
    orchestrate: async (message) => {
      received.push(message);
      return makeResult();
    },
  });

  const queries = [
    "Find homes in Irvine",
    "Only show homes with a pool",
    "Show Irvine market trends",
    "Recommend similar properties",
    "Compare the first two properties",
    "Explain DaysOnMarket",
    "Draft an email with the market report",
  ];

  for (const query of queries) {
    const result = await onWhatsAppMessage(
      query,
      USER_A,
      dependencies
    );

    assert.equal(result.success, true);
    assert.equal(result.route, "property-search");
  }

  assert.deepEqual(received, queries);
});
