import { test } from "node:test";
import assert from "node:assert/strict";

import {
  validateRecommendationPrice,
} from "../src/recommendation-comps";

import type { query } from "../src/mysql";

const now = new Date("2026-12-17T00:00:00Z");

const validRow = {
  avg_ppsf: "800",
  comp_count: 10,
  latest_close_date: "2026-12-01",
};

function mockQuery(
  row: Record<string, unknown>
): typeof query {
  return async <T>(
    sql: string,
    params: any[] = []
  ): Promise<T[]> => {
    assert.match(sql, /CloseDate <= CURDATE\(\)/);
    assert.match(sql, /ClosePrice > 0/);
    assert.deepEqual(params, ["Irvine", 1600, 2400]);
    return [row] as T[];
  };
}

test("calculates comparable price estimate", async () => {
  const r = await validateRecommendationPrice(
    "Irvine", 2000, 1600000,
    mockQuery(validRow), now
  );

  assert.equal(r.estimatedCompPrice, 1600000);
  assert.equal(r.compCount, 10);
  assert.equal(r.deltaPct, 0);
  assert.match(r.assessment, /near/);
});

test("identifies asking price above estimate", async () => {
  const r = await validateRecommendationPrice(
    "Irvine", 2000, 1920000,
    mockQuery(validRow), now
  );

  assert.equal(r.deltaPct, 20);
  assert.match(r.assessment, /above/);
});

test("identifies asking price below estimate", async () => {
  const r = await validateRecommendationPrice(
    "Irvine", 2000, 1280000,
    mockQuery(validRow), now
  );

  assert.equal(r.deltaPct, -20);
  assert.match(r.assessment, /below/);
});

test("withholds estimate for insufficient comparable sales", async () => {
  const r = await validateRecommendationPrice(
    "Irvine", 2000, 1600000,
    mockQuery({ ...validRow, comp_count: 4 }), now
  );

  assert.equal(r.estimatedCompPrice, null);
  assert.equal(r.deltaPct, null);
  assert.match(r.assessment, /Insufficient/);
});

test("withholds estimate for stale comparable sales", async () => {
  const r = await validateRecommendationPrice(
    "Irvine", 2000, 1600000,
    mockQuery({
      ...validRow,
      latest_close_date: "2026-09-17",
    }), now
  );

  assert.equal(r.estimatedCompPrice, null);
  assert.equal(r.deltaPct, null);
  assert.match(r.assessment, /Insufficient/);
});

test("invalid comparable dates withhold estimates", async () => {
  for (const date of [null, "invalid", "2026-12-18"]) {
    const r = await validateRecommendationPrice(
      "Irvine", 2000, 1600000,
      mockQuery({
        ...validRow,
        latest_close_date: date,
      }), now
    );

    assert.equal(r.estimatedCompPrice, null);
    assert.equal(r.deltaPct, null);
  }
});

test("rejects invalid numeric inputs before querying", async () => {
  const noQuery: typeof query = async () => {
    throw new Error("Unexpected database query");
  };

  for (const value of [NaN, Infinity, -Infinity, 0, -1]) {
    await assert.rejects(
      validateRecommendationPrice(
        "Irvine", value, 1600000, noQuery, now
      ), /Valid city/
    );

    await assert.rejects(
      validateRecommendationPrice(
        "Irvine", 2000, value, noQuery, now
      ), /Valid city/
    );
  }
});
