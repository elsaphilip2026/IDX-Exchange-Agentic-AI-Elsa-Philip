import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyIntent } from "../src/intent-classifier";
import { decomposeQuery } from "../src/query-decomposer";

const marketQueries = [
  "Have property prices been rising in Pasadena?",
  "Tell me whether property prices have been rising in Pasadena",
  "Home prices have been falling in Irvine",
  "Property prices were increasing in Pasadena",
  "Home prices have increased in Irvine",
  "Property prices are going down in Pasadena",
  "Property prices are rising in Irvine",
  "Show me market trends in Pasadena",
];

for (const query of marketQueries) {
  test(`Market classification: ${query}`, () => {
    const result = classifyIntent(query);

    assert.equal(result.intent, "market");
    assert.deepEqual(result.agents, ["market"]);
  });
}

const mixedQuery =
  "Find homes in Pasadena under $800,000 with at least " +
  "2 bedrooms and tell me whether property prices " +
  "have been rising over the last 6 months.";

test("Week 10: exact failed mixed-intent query", () => {
  const result = classifyIntent(mixedQuery);

  assert.equal(result.intent, "mixed");
  assert.deepEqual(result.agents, ["search", "market"]);
});

test("Week 10: mixed query decomposition", () => {
  const classification = classifyIntent(mixedQuery);
  const tasks = decomposeQuery(
    mixedQuery,
    classification.agents
  );

  assert.equal(tasks.length, 2);

  const search = tasks.find(task => task.agent === "search");
  const market = tasks.find(task => task.agent === "market");

  assert.ok(search);
  assert.ok(market);

  assert.match(search.query, /Pasadena/i);
  assert.match(search.query, /\$800,000/);
  assert.match(search.query, /2 bedrooms/i);

  assert.match(market.query, /Pasadena/i);
  assert.match(market.query, /6 months/i);
  assert.match(market.query, /rising/i);
});

test("Ordinary property search remains search-only", () => {
  const result = classifyIntent(
    "Find homes in Pasadena under $800,000"
  );

  assert.equal(result.intent, "search");
  assert.deepEqual(result.agents, ["search"]);
});
