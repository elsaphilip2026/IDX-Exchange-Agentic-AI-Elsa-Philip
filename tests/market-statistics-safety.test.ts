import { test } from "node:test";
import assert from "node:assert/strict";

import {
  getCityMarketSummary,
  getMonthlyPriceTrend,
} from "../src/market-statistics";

import type { query } from "../src/mysql";

function mockQuery(...batches: unknown[][]): typeof query {
  let index = 0;

  return async <T>(
    sql: string,
    params: any[] = []
  ): Promise<T[]> => {
    assert.ok(index < batches.length);
    assert.match(sql, /CloseDate <= CURDATE\(\)/);
    assert.deepEqual(params, ["Irvine", 6]);
    return batches[index++] as T[];
  };
}

const summaryRow = {
  city: "Irvine",
  sold_count: "3",
  avg_close_price: "1500000",
  avg_price_per_sqft: "810",
  avg_dom: "42.7",
  list_to_close_pct: "97.7",
};

test("empty median results return null", async () => {
  const result = await getCityMarketSummary(
    "Irvine", 6, mockQuery([summaryRow], [])
  );

  assert.ok(result);
  assert.equal(result.median_close_price, null);
  assert.equal(result.avg_dom, 42.7);
  assert.equal(result.sold_count, 3);
});

test("calculates odd median correctly", async () => {
  const result = await getCityMarketSummary(
    "Irvine", 6, mockQuery([summaryRow], [
      { ClosePrice: 1000000 },
      { ClosePrice: 1500000 },
      { ClosePrice: 2000000 },
    ])
  );

  assert.equal(result?.median_close_price, 1500000);
});

test("calculates even median correctly", async () => {
  const result = await getCityMarketSummary(
    "Irvine", 6, mockQuery([summaryRow], [
      { ClosePrice: "1000000" },
      { ClosePrice: "2000000" },
    ])
  );

  assert.equal(result?.median_close_price, 1500000);
});

function trendRow(month: string, price: number) {
  return {
    month,
    sales: "10",
    avg_price: price,
    avg_price_per_sqft: "810",
    avg_dom: "42.7",
  };
}

test("missing months do not produce monthly changes", async () => {
  const result = await getMonthlyPriceTrend(
    "Irvine", 6, mockQuery([
      trendRow("2026-06", 1000000),
      trendRow("2026-08", 1200000),
    ])
  );

  assert.equal(result[0].price_change_pct, null);
  assert.equal(result[1].price_change_pct, null);
});

test("consecutive months across years calculate correctly", async () => {
  const result = await getMonthlyPriceTrend(
    "Irvine", 6, mockQuery([
      trendRow("2025-12", 1000000),
      trendRow("2026-01", 1100000),
    ])
  );

  assert.equal(result[0].price_change_pct, null);
  assert.equal(result[1].price_change_pct, 10);
  assert.equal(result[1].avg_dom, 42.7);
  assert.equal(result[1].sales, 10);
});

test("unavailable numeric values remain null", async () => {
  const result = await getMonthlyPriceTrend(
    "Irvine", 6, mockQuery([
      {
        ...trendRow("2026-06", 1000000),
        avg_price: null,
        avg_price_per_sqft: "",
        avg_dom: "invalid",
      },
    ])
  );

  assert.equal(result[0].avg_price, null);
  assert.equal(result[0].avg_price_per_sqft, null);
  assert.equal(result[0].avg_dom, null);
  assert.equal(result[0].price_change_pct, null);
});
