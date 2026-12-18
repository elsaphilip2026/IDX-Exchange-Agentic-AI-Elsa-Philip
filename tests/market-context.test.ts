import test from "node:test";
import assert from "node:assert/strict";
import { classifyWithContext } from "../src/context-aware-intent";
import {
  getSession,
  updateSession,
  clearSession,
  getSessionPropertyFilters
} from "../src/session-memory";

test("market context recognizes reporting period follow-ups", async () => {
  const user = "market-context-test";

  updateSession(user, {
    marketCity: "Irvine",
    marketPeriodMonths: 6,
    lastMarketContext: true
  });

  try {
    for (const q of [
      "What about the last 12 months?",
      "What about the last year?",
      "What about the last three months?",
      "What about the last 0 months?"
    ]) {
      const r = await classifyWithContext(q, user);
      assert.equal(r.intent, "market");
    }
  } finally {
    clearSession(user);
  }
});

test("market metadata does not contaminate property filters", () => {
  const user = "market-filter-test";

  updateSession(user, {
    city: "Irvine",
    maxPrice: 1200000,
    bedrooms: 3,
    marketCity: "San Diego",
    marketPeriodMonths: 6,
    lastMarketContext: true
  });

  try {
    assert.deepEqual(
      getSessionPropertyFilters(getSession(user)),
      {city: "Irvine", maxPrice: 1200000, bedrooms: 3}
    );
  } finally {
    clearSession(user);
  }
});

test("market context is isolated and cleared on reset", () => {
  const user = "market-isolation-a";

  updateSession(user, {
    marketCity: "Irvine",
    lastMarketContext: true
  });

  assert.equal(
    getSession("market-isolation-b").marketCity,
    undefined
  );

  clearSession(user);

  assert.equal(getSession(user).marketCity, undefined);
  assert.equal(getSession(user).lastMarketContext, undefined);
});

test("unknown requests deactivate previous market context", async () => {
  const { orchestrate } = await import("../src/orchestrator");
  const user = "market-unknown-test";

  updateSession(user, {
    marketCity: "Irvine",
    lastMarketContext: true
  });

  try {
    const r = await orchestrate("???", user);
    assert.equal(r.intent, "unknown");
    assert.equal(getSession(user).lastMarketContext, false);

    const next = await classifyWithContext(
      "What about the last 12 months?", user
    );
    assert.equal(next.intent, "unknown");
  } finally {
    clearSession(user);
  }
});

test("orchestrator reset clears market context", async () => {
  const { orchestrate } = await import("../src/orchestrator");
  const user = "market-reset-test";

  updateSession(user, {
    marketCity: "Irvine",
    lastMarketContext: true
  });

  try {
    const r = await orchestrate("reset", user);
    assert.equal(r.route, "session-reset");
    assert.equal(getSession(user).marketCity, undefined);
    assert.equal(getSession(user).lastMarketContext, undefined);
  } finally {
    clearSession(user);
  }
});
