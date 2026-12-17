import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMarketPeriod } from "../src/market-period-parser";

const validCases: Array<[string, number]> = [
  ["Market trends over the last 6 months", 6],
  ["Property prices in the past 3 months", 3],
  ["Market trends for the previous 9 months", 9],
  ["Market trends over the last six months", 6],
  ["Market trends over the last year", 12],
  ["Market trends over the past 2 years", 24],
  ["Market trends over the last month", 1],
  ["Market trends for the past twelve months", 12],
  ["Market trends over the last 60 months", 60],
  ["Market trends over the last 1 month", 1],
  ["Market trends over the last 5 years", 60],
  ["Have property prices been rising over the last 6 months in Pasadena?", 6],
];

for (const [query, expectedMonths] of validCases) {
  test(`Valid market period: ${query}`, () => {
    assert.deepEqual(parseMarketPeriod(query), {
      months: expectedMonths,
      explicit: true,
      valid: true,
    });
  });
}

const invalidCases = [
  "Market trends over the last 0 months",
  "Market trends over the last 61 months",
  "Market trends over the last -3 months",
  "Market trends over the last 1.5 months",
  "Market trends over the last 6 years",
];

for (const query of invalidCases) {
  test(`Invalid market period: ${query}`, () => {
    const result = parseMarketPeriod(query);

    assert.equal(result.explicit, true);
    assert.equal(result.valid, false);
  });
}

test("Default reporting period remains 12 months", () => {
  assert.deepEqual(
    parseMarketPeriod("Show me market trends in Pasadena"),
    {
      months: 12,
      explicit: false,
      valid: true,
    }
  );
});

test("Property budget and bedroom numbers are not reporting periods", () => {
  assert.deepEqual(
    parseMarketPeriod(
      "Find homes under $800,000 with at least 2 bedrooms"
    ),
    {
      months: 12,
      explicit: false,
      valid: true,
    }
  );
});
