import { test } from "node:test";
import assert from "node:assert/strict";

import {
  marketEmailDraft,
  type MarketEmailDependencies,
} from "../src/market-email-draft";

function createMockDependencies() {
  const calls: Array<{
    method: string;
    city?: string;
    months?: number;
  }> = [];

  const dependencies: MarketEmailDependencies = {
    detectMarketCity: async () => {
      calls.push({ method: "detectMarketCity" });
      return "Pasadena";
    },

    getCityMarketSummary: async (city, months) => {
      calls.push({
        method: "getCityMarketSummary",
        city,
        months,
      });

      return {
        city,
        sold_count: 314,
        median_close_price: 1277500,
        avg_close_price: 1655547,
        avg_price_per_sqft: 816,
        avg_dom: 38.8,
        list_to_close_pct: 102.2,
      };
    },

    getMonthlyPriceTrend: async (city, months) => {
      calls.push({
        method: "getMonthlyPriceTrend",
        city,
        months,
      });

      return [
        {
          month: "2026-06",
          sales: 71,
          avg_price: 1584648,
          avg_price_per_sqft: 810,
          avg_dom: 29.3,
          price_change_pct: null,
        },
        {
          month: "2026-09",
          sales: 38,
          avg_price: 1709921,
          avg_price_per_sqft: 820,
          avg_dom: 49.7,
          price_change_pct: 7.9,
        },
      ];
    },

    getMarketDataCoverage: async (city) => {
      calls.push({
        method: "getMarketDataCoverage",
        city,
      });

      return {
        city,
        earliest_sale: "2026-03-18",
        latest_sale: "2026-09-17",
        total_sales: 565,
        available_months: 6,
        has_full_12_months: false,
      };
    },

    getInventoryComparison: async (city, months) => {
      calls.push({
        method: "getInventoryComparison",
        city,
        months,
      });

      return {
        city,
        active_listings: 316,
        sold_count: 314,
        months_analyzed: 6,
        avg_monthly_sales: 52.3,
        months_of_inventory: null,
      } as Awaited<
        ReturnType<
          MarketEmailDependencies["getInventoryComparison"]
        >
      >;
    },
  };

  return { dependencies, calls };
}

const validCases: Array<[string, number]> = [
  ["over the last 6 months", 6],
  ["over the past 3 months", 3],
  ["over the last six months", 6],
  ["over the last month", 1],
  ["over the past 2 years", 24],
  ["over the last 60 months", 60],
  ["", 12],
];

for (const [duration, expectedMonths] of validCases) {
  test(
    `Market email uses ${expectedMonths} months: ${duration || "default"}`,
    async () => {
      const { dependencies, calls } =
        createMockDependencies();

      const result = await marketEmailDraft(
        `Draft a market email for Pasadena ${duration}`,
        `market-email-period-${duration}`,
        dependencies
      );

      assert.deepEqual(
        calls.filter(
          (call) =>
            call.method === "getCityMarketSummary"
        ),
        [
          {
            method: "getCityMarketSummary",
            city: "Pasadena",
            months: expectedMonths,
          },
        ]
      );

      assert.deepEqual(
        calls.filter(
          (call) =>
            call.method === "getMonthlyPriceTrend"
        ),
        [
          {
            method: "getMonthlyPriceTrend",
            city: "Pasadena",
            months: expectedMonths,
          },
        ]
      );

      assert.deepEqual(
        calls.filter(
          (call) =>
            call.method === "getInventoryComparison"
        ),
        [
          {
            method: "getInventoryComparison",
            city: "Pasadena",
            months: 6,
          },
        ]
      );

      const unit =
        expectedMonths === 1 ? "month" : "months";

      assert.ok(
        result.body.includes(
          `Requested reporting period: Last ${expectedMonths} ${unit}`
        )
      );

      assert.equal(
        result.subject,
        "Housing Market Summary - Pasadena"
      );

      assert.equal(result.count, 314);

      assert.ok(
        result.reply.includes("No email has been sent")
      );
    }
  );
}

const invalidCases = [
  "over the last 0 months",
  "over the last 65 months",
  "over the last -3 months",
  "over the last 1.5 months",
  "over the last 6 years",
];

for (const duration of invalidCases) {
  test(
    `Market email rejects invalid period: ${duration}`,
    async () => {
      const { dependencies, calls } =
        createMockDependencies();

      const result = await marketEmailDraft(
        `Draft a market email for Pasadena ${duration}`,
        "invalid-market-email-period",
        dependencies
      );

      assert.equal(result.count, 0);
      assert.equal(result.subject, "");
      assert.equal(result.body, "");

      assert.ok(
        result.reply.includes(
          "between 1 and 60 whole months"
        )
      );

      assert.deepEqual(calls, []);
    }
  );
}

test("Market email preserves data limitations", async () => {
  const { dependencies } = createMockDependencies();

  const result = await marketEmailDraft(
    "Draft a Pasadena market email over the last 6 months",
    "market-email-limitations",
    dependencies
  );

  assert.ok(
    result.body.includes(
      "may not represent current market conditions"
    )
  );

  assert.ok(
    result.body.includes(
      "The requested 6-month period may contain incomplete monthly records."
    )
  );

  assert.ok(
    result.body.includes(
      "Monthly trends may include partial months."
    )
  );

  assert.ok(
    result.body.includes(
      "Market statistics are citywide"
    )
  );

  assert.ok(
    result.body.includes(
      "Inventory calculations use a separate six-month reporting window."
    )
  );

  assert.ok(
    result.body.includes(
      "2026-03-18 to 2026-09-17"
    )
  );

  assert.ok(
    result.reply.includes(
      "This is a draft only. No email has been sent."
    )
  );
});

test("market email discloses historical data limitations", async () => {
  const { dependencies } = createMockDependencies();

  const result = await marketEmailDraft(
    "Draft a market email for Pasadena over the last 6 months",
    "market-email-coverage-test",
    dependencies
  );

  assert.match(result.body, /Latest recorded sale: 2026-09-17/);
  assert.match(result.body, /Missing recent sales records/);
  assert.match(result.body, /Monthly trends may include partial months/);
  assert.match(result.body, /Months of inventory: Unavailable/);
  assert.match(result.body, /reliable calculation requirements were not met/);
  assert.match(result.reply, /No email has been sent/);
});
