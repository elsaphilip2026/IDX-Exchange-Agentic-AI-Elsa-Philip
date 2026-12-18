import { test } from "node:test";
import assert from "node:assert/strict";

import {
  parsePropertySearch,
  PropertyFilters
} from "../src/property-search-parser";

interface TestCase {
  query: string;
  expected: PropertyFilters;
}

const testCases: TestCase[] = [
  {
    query: "Find me a 3 bedroom house in Beverly Hills under $5m",
    expected: {
      city: "Beverly Hills",
      bedrooms: 3,
      maxPrice: 5000000,
      propertyType: "SingleFamilyResidence"
    }
  },
  {
    query: "Show me a 2 bed condo in Los Angeles below 800k",
    expected: {
      city: "Los Angeles",
      bedrooms: 2,
      maxPrice: 800000,
      propertyType: "Condominium"
    }
  },
  {
    query: "I want a 4 bedroom house in San Diego under 1m with a pool",
    expected: {
      city: "San Diego",
      bedrooms: 4,
      maxPrice: 1000000,
      propertyType: "SingleFamilyResidence",
      pool: "True"
    }
  },
  {
    query: "Find a 3 bed townhouse in Irvine over $700,000",
    expected: {
      city: "Irvine",
      bedrooms: 3,
      minPrice: 700000,
      propertyType: "Townhouse"
    }
  },
  {
    query: "Show me a single family home in Sacramento with 3 bedrooms and 2 bathrooms",
    expected: {
      city: "Sacramento",
      bedrooms: 3,
      bathrooms: 2,
      propertyType: "SingleFamilyResidence"
    }
  },
  {
    query: "Find a 4 bed 3 bath house under $750,000 with a view",
    expected: {
      bedrooms: 4,
      bathrooms: 3,
      maxPrice: 750000,
      propertyType: "SingleFamilyResidence",
      hasView: "True"
    }
  },
  {
    query: "Show me a 3 bedroom 2 bathroom condo in San Jose below 900k",
    expected: {
      city: "San Jose",
      bedrooms: 3,
      bathrooms: 2,
      maxPrice: 900000,
      propertyType: "Condominium"
    }
  },
  {
    query: "I need a 5 bedroom house with at least 2500 sq ft",
    expected: {
      bedrooms: 5,
      minSqft: 2500,
      propertyType: "SingleFamilyResidence"
    }
  },
  {
    query: "Find a 2 bed 1.5 bath condo under 650k with a pool",
    expected: {
      bedrooms: 2,
      bathrooms: 1.5,
      maxPrice: 650000,
      propertyType: "Condominium",
      pool: "True"
    }
  },
  {
    query:
      "Show me 3-bedroom condos in Irvine under $1.5M with a pool and HOA under $500",
    expected: {
      city: "Irvine",
      bedrooms: 3,
      maxPrice: 1500000,
      propertyType: "Condominium",
      pool: "True",
      maxHoa: 500
    }
  },
      {
    query: "Find me a 3 bedroom house under $5 million",
    expected: {
      bedrooms: 3,
      maxPrice: 5000000,
      propertyType: "SingleFamilyResidence"
    }
  }
];

testCases.forEach((scenario, index) => {
  test(`Original parser ${index + 1}: ${scenario.query}`, () => {
    const result = parsePropertySearch(scenario.query);
    assert.deepEqual(result, scenario.expected);
  });
});

test("city extraction stops before without pool", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine without a pool"),
    { city: "Irvine", pool: "False" }
  );
});

test("city extraction stops before without view", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine without a view"),
    { city: "Irvine", hasView: "False" }
  );
});

test("city extraction stops before between price range", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $500k and $900k"),
    { city: "Irvine", minPrice: 500000, maxPrice: 900000 }
  );
});

test("city extraction stops before minimum sqft", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine minimum 2500 sqft"),
    { city: "Irvine", minSqft: 2500 }
  );
});

test("city extraction preserves Beverly Hills before price", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Beverly Hills under $5m"),
    { city: "Beverly Hills", maxPrice: 5000000 }
  );
});

test("city extraction preserves Los Angeles before pool", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Los Angeles with a pool"),
    { city: "Los Angeles", pool: "True" }
  );
});

test("minimum sqft does not become minimum price", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine over 2000 sqft"),
    { city: "Irvine", minSqft: 2000 }
  );
});

test("maximum sqft does not become maximum price", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine under 3000 sqft"),
    { city: "Irvine", maxSqft: 3000 }
  );
});

test("minimum keyword applies to sqft instead of price", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with minimum 2500 sqft"),
    { city: "Irvine", minSqft: 2500 }
  );
});

test("maximum price and minimum sqft remain independent", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine under $900k with over 2000 sqft"),
    {
      city: "Irvine",
      maxPrice: 900000,
      minSqft: 2000
    }
  );
});

test("minimum price and maximum sqft remain independent", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine over $500k with under 3000 sqft"),
    {
      city: "Irvine",
      minPrice: 500000,
      maxSqft: 3000
    }
  );
});

test("parser supports combined minimum and maximum sqft", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine over 1500 sqft and under 3000 sqft"),
    {
      city: "Irvine",
      minSqft: 1500,
      maxSqft: 3000
    }
  );
});

test("plain square footage becomes minimum sqft", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with 2500 square feet"),
    {
      city: "Irvine",
      minSqft: 2500
    }
  );
});

test("parser supports price range using k suffix", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $500k and $900k"),
    {
      city: "Irvine",
      minPrice: 500000,
      maxPrice: 900000
    }
  );
});

test("parser supports comma-separated price ranges", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $500,000 and $900,000"),
    {
      city: "Irvine",
      minPrice: 500000,
      maxPrice: 900000
    }
  );
});

test("parser supports decimal million price ranges", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $1.2m and $1.5m"),
    {
      city: "Irvine",
      minPrice: 1200000,
      maxPrice: 1500000
    }
  );
});

test("parser supports written million price ranges", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between 1 million and 2 million"),
    {
      city: "Irvine",
      minPrice: 1000000,
      maxPrice: 2000000
    }
  );
});

test("parser supports independent minimum and maximum prices", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine over $500k and under $900k"),
    { city: "Irvine", minPrice: 500000, maxPrice: 900000 }
  );
});

test("parser supports price range with pool preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $500k and $900k with a pool"),
    {
      city: "Irvine",
      minPrice: 500000,
      maxPrice: 900000,
      pool: "True"
    }
  );
});

test("parser supports price range with minimum sqft", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine between $500k and $900k with over 2000 sqft"),
    {
      city: "Irvine",
      minPrice: 500000,
      maxPrice: 900000,
      minSqft: 2000
    }
  );
});

test("parser recognizes hyphenated single-family homes", () => {
  assert.deepEqual(
    parsePropertySearch("Find single-family homes in Irvine"),
    { city: "Irvine", propertyType: "SingleFamilyResidence" }
  );
});

test("parser recognizes single family homes", () => {
  assert.deepEqual(
    parsePropertySearch("Find single family homes in Irvine"),
    { city: "Irvine", propertyType: "SingleFamilyResidence" }
  );
});

test("parser recognizes plural houses", () => {
  assert.deepEqual(
    parsePropertySearch("Find houses in Irvine"),
    { city: "Irvine", propertyType: "SingleFamilyResidence" }
  );
});

test("parser recognizes plural condos", () => {
  assert.deepEqual(
    parsePropertySearch("Find condos in Irvine"),
    { city: "Irvine", propertyType: "Condominium" }
  );
});

test("parser recognizes plural condominiums", () => {
  assert.deepEqual(
    parsePropertySearch("Find condominiums in Irvine"),
    { city: "Irvine", propertyType: "Condominium" }
  );
});

test("parser recognizes plural townhouses", () => {
  assert.deepEqual(
    parsePropertySearch("Find townhouses in Irvine"),
    { city: "Irvine", propertyType: "Townhouse" }
  );
});

test("parser recognizes plural townhomes", () => {
  assert.deepEqual(
    parsePropertySearch("Find townhomes in Irvine"),
    { city: "Irvine", propertyType: "Townhouse" }
  );
});

test("parser recognizes land property type", () => {
  assert.deepEqual(
    parsePropertySearch("Find land in Irvine"),
    { city: "Irvine", propertyType: "UnimprovedLand" }
  );
});

test("landscaping does not trigger land property type", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with landscaping"),
    { city: "Irvine" }
  );
});

test("clubhouse does not trigger house property type", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with a clubhouse"),
    { city: "Irvine" }
  );
});

test("under 30 DOM produces exclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with under 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 29 }
  );
});

test("below 30 DOM produces exclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with below 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 29 }
  );
});

test("less than 30 DOM produces exclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with less than 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 29 }
  );
});

test("fewer than 30 DOM produces exclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with fewer than 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 29 }
  );
});

test("maximum 30 DOM produces inclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with maximum 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 30 }
  );
});

test("at most 30 DOM produces inclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with at most 30 DOM"),
    { city: "Irvine", maxDaysOnMarket: 30 }
  );
});

test("under 60 CDOM produces exclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with under 60 CDOM"),
    { city: "Irvine", maxCumulativeDaysOnMarket: 59 }
  );
});

test("maximum 60 CDOM produces inclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with maximum 60 CDOM"),
    { city: "Irvine", maxCumulativeDaysOnMarket: 60 }
  );
});

test("at most 60 CDOM produces inclusive threshold", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with at most 60 CDOM"),
    { city: "Irvine", maxCumulativeDaysOnMarket: 60 }
  );
});

test("maximum price and DOM remain independent", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine under $900k with maximum 30 DOM"),
    {
      city: "Irvine",
      maxPrice: 900000,
      maxDaysOnMarket: 30
    }
  );
});

test("parser supports independent DOM and CDOM constraints", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with under 30 DOM and maximum 60 CDOM"),
    {
      city: "Irvine",
      maxDaysOnMarket: 29,
      maxCumulativeDaysOnMarket: 60
    }
  );
});

test("parser recognizes positive pool preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with a pool"),
    { city: "Irvine", pool: "True" }
  );
});

test("parser recognizes without a pool preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine without a pool"),
    { city: "Irvine", pool: "False" }
  );
});

test("parser recognizes with no pool preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with no pool"),
    { city: "Irvine", pool: "False" }
  );
});

test("parser recognizes standalone no pool refinement", () => {
  assert.deepEqual(
    parsePropertySearch("No pool"),
    { pool: "False" }
  );
});

test("parser recognizes positive view preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with a view"),
    { city: "Irvine", hasView: "True" }
  );
});

test("parser recognizes without a view preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine without a view"),
    { city: "Irvine", hasView: "False" }
  );
});

test("parser recognizes with no view preference", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with no view"),
    { city: "Irvine", hasView: "False" }
  );
});

test("parser recognizes standalone no view refinement", () => {
  assert.deepEqual(
    parsePropertySearch("No view"),
    { hasView: "False" }
  );
});

test("parser supports positive pool and negative view", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine with a pool and without a view"),
    {
      city: "Irvine",
      pool: "True",
      hasView: "False"
    }
  );
});

test("parser supports negative pool and positive view", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine without a pool and with a view"),
    {
      city: "Irvine",
      pool: "False",
      hasView: "True"
    }
  );
});

test("parser does not introduce unspecified amenity filters", () => {
  assert.deepEqual(
    parsePropertySearch("Find homes in Irvine under $900k"),
    {
      city: "Irvine",
      maxPrice: 900000
    }
  );
});

test("parser recognizes written bedroom counts", () => {
  assert.equal(
    parsePropertySearch("At least three bedrooms").bedrooms,
    3
  );

  assert.equal(
    parsePropertySearch("Four-bedroom homes").bedrooms,
    4
  );
});

test("parser combines written bedrooms and pool preference", () => {
  const filters = parsePropertySearch(
    "Only show homes with at least three bedrooms and a pool"
  );

  assert.equal(filters.bedrooms, 3);
  assert.equal(filters.pool, "True");
});
