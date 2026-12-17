import { test } from "node:test";
import assert from "node:assert/strict";

import { formatForWhatsApp } from "../src/whatsapp-formatter";
import type { OrchestratorResult } from "../src/orchestrator";

function makeResult(
  reply: string,
  overrides: Partial<OrchestratorResult> = {}
): OrchestratorResult {
  return {
    intent: "search",
    agents: ["search"],
    route: "property-search",
    reply,
    results: [],
    executionTimeMs: 10,
    ...overrides,
  };
}

test("formats property search headings", () => {
  const result = formatForWhatsApp(
    makeResult("🏠 Matching Properties in Irvine")
  );

  assert.equal(
    result,
    "*🏠 Matching Properties in Irvine*"
  );
});

test("formats numbered property addresses", () => {
  const result = formatForWhatsApp(
    makeResult("1. 15 Brookfield, Irvine")
  );

  assert.equal(
    result,
    "*1. 15 Brookfield, Irvine*"
  );
});

test("preserves property details without duplication", () => {
  const details = [
    "Listing ID: 1190233597",
    "💰 Price: $799,000",
    "🛏 Bedrooms: 3",
    "🛁 Bathrooms: 2",
    "📐 Living area: 1220 sqft",
    "Days on market: 4",
    "Cumulative DOM: 4",
    "HOA: $157 Monthly",
    "Property type: Townhouse",
  ];

  const result = formatForWhatsApp(
    makeResult([
      "1. 15 Brookfield, Irvine",
      ...details,
    ].join("\n"))
  );

  for (const detail of details) {
    assert.ok(result.includes(detail));
    assert.equal(result.split(detail).length - 1, 1);
  }
});

test("formats semantic search headings", () => {
  const result = formatForWhatsApp(
    makeResult("🏠 AI-Ranked Properties in Irvine")
  );

  assert.equal(
    result,
    "*🏠 AI-Ranked Properties in Irvine*"
  );
});

test("preserves semantic search limitations", () => {
  const reply =
    "Similarity scores indicate relevance, not confirmed property features.";

  assert.equal(
    formatForWhatsApp(makeResult(reply)),
    reply
  );
});

test("formats market report headings", () => {
  const result = formatForWhatsApp(
    makeResult(
      "📊 Irvine Housing Market Report\n\nDATA COVERAGE",
      {
        intent: "market",
        agents: ["market"],
        route: "market-statistics",
      }
    )
  );

  assert.ok(
    result.includes("*📊 Irvine Housing Market Report*")
  );

  assert.ok(result.includes("*DATA COVERAGE*"));
});

test("preserves market statistics and limitations", () => {
  const reply = [
    "Median sold price: $1,494,444",
    "Months of inventory: Unavailable",
    "DATA LIMITATIONS",
    "Historical MLS records may not reflect current market conditions.",
  ].join("\n");

  const result = formatForWhatsApp(makeResult(reply));

  assert.ok(result.includes("Median sold price: $1,494,444"));
  assert.ok(result.includes("Months of inventory: Unavailable"));
  assert.ok(result.includes("*DATA LIMITATIONS*"));
  assert.ok(result.includes(
    "Historical MLS records may not reflect current market conditions."
  ));
});

test("formats recommendation headings", () => {
  const result = formatForWhatsApp(
    makeResult(
      "SIMILAR PROPERTY RECOMMENDATIONS\n\nReference listing ID: 1190233597"
    )
  );

  assert.ok(result.includes(
    "*SIMILAR PROPERTY RECOMMENDATIONS*"
  ));

  assert.ok(result.includes(
    "Reference listing ID: 1190233597"
  ));
});

test("preserves recommendation disclaimers", () => {
  const reply =
    "Comparable price estimates are not professional appraisals.";

  assert.equal(
    formatForWhatsApp(makeResult(reply)),
    reply
  );
});

test("formats property comparisons", () => {
  const result = formatForWhatsApp(
    makeResult([
      "🏡 Property Comparison: 2 vs 3",
      "Price: $799,000 | $829,888",
      "Bedrooms: 3 | 3",
      "HOA: $157 Monthly | $359 Monthly",
      "Values are shown in the same order as the two selected properties.",
    ].join("\n"))
  );

  assert.ok(result.includes(
    "*🏡 Property Comparison: 2 vs 3*"
  ));

  assert.ok(result.includes(
    "Price: $799,000 | $829,888"
  ));

  assert.ok(result.includes(
    "HOA: $157 Monthly | $359 Monthly"
  ));

  assert.ok(result.includes(
    "Values are shown in the same order as the two selected properties."
  ));
});

test("preserves RAG citations and schema details", () => {
  const result = formatForWhatsApp(
    makeResult([
      "## Database Schema",
      "- ClosePrice: decimal(12,2)",
      "- City: varchar(100)",
      "Source: california-sold-schema.txt",
    ].join("\n"))
  );

  assert.ok(result.includes("*Database Schema*"));
  assert.ok(result.includes("- ClosePrice: decimal(12,2)"));
  assert.ok(result.includes("- City: varchar(100)"));
  assert.ok(result.includes(
    "Source: california-sold-schema.txt"
  ));
});

test("preserves email drafts and draft-only disclaimer", () => {
  const result = formatForWhatsApp(
    makeResult([
      "EMAIL DRAFT",
      "Subject: Property Search Summary",
      "",
      "Hi,",
      "Here are the matching properties.",
      "",
      "Best regards,",
      "[Your Name]",
      "",
      "This is a draft only. No email has been sent.",
    ].join("\n"))
  );

  assert.ok(result.includes("*EMAIL DRAFT*"));
  assert.ok(result.includes(
    "Subject: Property Search Summary"
  ));
  assert.ok(result.includes("[Your Name]"));
  assert.ok(result.includes(
    "This is a draft only. No email has been sent."
  ));
});

test("formats mixed-intent sections in original order", () => {
  const result = formatForWhatsApp(
    makeResult([
      "COMBINED REAL ESTATE REPORT",
      "",
      "1. PROPERTY SEARCH RESULTS",
      "Matching homes in Irvine.",
      "",
      "2. MARKET ANALYSIS",
      "Historical market statistics.",
    ].join("\n"), {
      intent: "mixed",
      agents: ["search", "market"],
      route: "multi-agent-orchestrator",
    })
  );

  assert.ok(result.includes(
    "*COMBINED REAL ESTATE REPORT*"
  ));

  assert.ok(result.includes(
    "*1. PROPERTY SEARCH RESULTS*"
  ));

  assert.ok(result.includes(
    "*2. MARKET ANALYSIS*"
  ));

  assert.ok(
    result.indexOf("PROPERTY SEARCH RESULTS") <
    result.indexOf("MARKET ANALYSIS")
  );
});

test("preserves clarification requests", () => {
  const reply =
    "Which city would you like to search for properties in?";

  assert.equal(
    formatForWhatsApp(makeResult(reply)),
    reply
  );
});

test("preserves error messages", () => {
  const reply =
    "The market analysis could not be retrieved at this time.";

  assert.equal(
    formatForWhatsApp(makeResult(reply)),
    reply
  );
});

test("preserves session reset responses", () => {
  const reply =
    "Your previous search and preferences have been cleared.";

  assert.equal(
    formatForWhatsApp(makeResult(reply)),
    reply
  );
});

test("converts Markdown headings", () => {
  assert.equal(
    formatForWhatsApp(makeResult("## Market Overview")),
    "*Market Overview*"
  );
});

test("converts inline Markdown bold", () => {
  assert.equal(
    formatForWhatsApp(makeResult("Price: **$799,000**")),
    "Price: *$799,000*"
  );
});

test("preserves existing WhatsApp bold formatting", () => {
  assert.equal(
    formatForWhatsApp(makeResult("*Property Results*")),
    "*Property Results*"
  );
});

test("removes excessive blank lines", () => {
  assert.equal(
    formatForWhatsApp(makeResult("First\n\n\n\nSecond")),
    "First\n\nSecond"
  );
});

test("normalizes Windows line endings", () => {
  assert.equal(
    formatForWhatsApp(makeResult("First\r\nSecond")),
    "First\nSecond"
  );
});

test("handles empty responses", () => {
  assert.equal(
    formatForWhatsApp(makeResult("")),
    "No results found."
  );
});

test("handles whitespace-only responses", () => {
  assert.equal(
    formatForWhatsApp(makeResult("   \n  ")),
    "No results found."
  );
});
