import { test } from "node:test";
import assert from "node:assert/strict";
import { handleSearchMessage } from "../src/conversational-search";
import {
  getSession,
  updateSession,
  getSessionPropertyFilters,
} from "../src/session-memory";

test("mixed pagination and price refinement prioritizes new criteria", () => {
  const user = "memory-mixed-price";
  handleSearchMessage(user, "Find homes in Irvine");
  handleSearchMessage(user, "Under $1.2 million");

  const s = handleSearchMessage(user, "Show more under $900,000");

  assert.equal(s.city, "Irvine");
  assert.equal(s.maxPrice, 900000);
  assert.equal(s.page, 1);
});

test("ordinary pagination retains existing filters", () => {
  const user = "memory-pagination";
  handleSearchMessage(user, "Find homes in Irvine");
  handleSearchMessage(user, "Under $1.2 million");

  const s = handleSearchMessage(user, "Show more");

  assert.equal(s.city, "Irvine");
  assert.equal(s.maxPrice, 1200000);
  assert.equal(s.page, 2);
});

test("search refinement invalidates previous listing results", () => {
  const user = "memory-stale-refinement";
  handleSearchMessage(user, "Find homes in Irvine");

  updateSession(user, {
    lastResults: [{ L_ListingID: "SYNTHETIC001" }]
  });

  const s = handleSearchMessage(user, "Under $900,000");

  assert.deepEqual(s.lastResults, []);
  assert.equal(s.maxPrice, 900000);
  assert.equal(s.page, 1);
});

test("pagination invalidates previous listing results", () => {
  const user = "memory-stale-pagination";
  handleSearchMessage(user, "Find homes in Irvine");

  updateSession(user, {
    lastResults: [{ L_ListingID: "SYNTHETIC002" }]
  });

  const s = handleSearchMessage(user, "Show more");

  assert.deepEqual(s.lastResults, []);
  assert.equal(s.page, 2);
  assert.equal(s.city, "Irvine");
});

test("contradictory session filters are blocked and recoverable", () => {
  const user = "memory-filter-recovery";

  handleSearchMessage(user, "Find homes in Irvine");
  handleSearchMessage(user, "Under $1.2 million");

  const invalid = handleSearchMessage(user, "Over $2 million");

  assert.throws(() => getSessionPropertyFilters(invalid));

  const recovered = handleSearchMessage(user, "Under $3 million");

  assert.doesNotThrow(() => getSessionPropertyFilters(recovered));
  assert.equal(recovered.maxPrice, 3000000);
  assert.equal(recovered.city, "Irvine");
});

test("reset clears listing results without affecting another user", () => {
  const a = "memory-reset-a";
  const b = "memory-reset-b";

  handleSearchMessage(a, "Find homes in Irvine");
  handleSearchMessage(b, "Find homes in Anaheim");

  updateSession(a, {
    lastResults: [{ L_ListingID: "SYNTHETIC003" }]
  });

  const s = handleSearchMessage(a, "Reset");

  assert.equal(s.city, undefined);
  assert.equal(s.lastResults, undefined);
  assert.equal(s.page, 1);
  assert.equal(getSession(b).city, "Anaheim");
});
