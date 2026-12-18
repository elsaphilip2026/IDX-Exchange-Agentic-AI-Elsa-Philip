import { test } from "node:test";
import assert from "node:assert/strict";
import { buildListingSearchQuery } from "../src/listing-search";

test("listing security isolates apostrophes in city values", () => {
  const baseline = buildListingSearchQuery({ city: "Irvine" });
  const city = "Test'City";
  const result = buildListingSearchQuery({ city });

  assert.equal(result.sql, baseline.sql);
  assert.deepEqual(result.params, [city, 10, 0]);
  assert.ok(!result.sql.includes(city));
});

test("listing security isolates double quotes in city values", () => {
  const baseline = buildListingSearchQuery({ city: "Irvine" });
  const city = 'Test"City';
  const result = buildListingSearchQuery({ city });

  assert.equal(result.sql, baseline.sql);
  assert.deepEqual(result.params, [city, 10, 0]);
  assert.ok(!result.sql.includes(city));
});

test("listing security isolates SQL punctuation in city values", () => {
  const baseline = buildListingSearchQuery({ city: "Irvine" });

  for (const city of ["Test;City", "Test--City", "Test?City"]) {
    const result = buildListingSearchQuery({ city });

    assert.equal(result.sql, baseline.sql);
    assert.deepEqual(result.params, [city, 10, 0]);
    assert.ok(!result.sql.includes(city));
  }
});

test("listing security isolates property type punctuation", () => {
  const baseline = buildListingSearchQuery({
    propertyType: "Residential",
  });

  for (const value of ["Test;Type", "Test--Type", "Test?Type"]) {
    const result = buildListingSearchQuery({
      propertyType: value,
    });

    assert.equal(result.sql, baseline.sql);
    assert.deepEqual(result.params, [value, 10, 0]);
    assert.ok(!result.sql.includes(value));
  }
});

test("listing security isolates HOA frequency punctuation", () => {
  const baseline = buildListingSearchQuery({
    hoaFrequency: "Monthly",
  });

  for (const value of ["Test;Fee", "Test--Fee", "Test?Fee"]) {
    const result = buildListingSearchQuery({
      hoaFrequency: value,
    });

    assert.equal(result.sql, baseline.sql);
    assert.deepEqual(result.params, [value, 10, 0]);
    assert.ok(!result.sql.includes(value));
  }
});

test("listing security rejects malformed price inputs", () => {
  const cases = [
    { minPrice: "500000 OR 1=1" },
    { maxPrice: "1200000; SELECT 1" },
  ];

  for (const filters of cases) {
    assert.throws(
      () => buildListingSearchQuery(filters as any),
      /Invalid numeric filter/
    );
  }
});

test("listing security rejects malformed property size inputs", () => {
  const cases = [
    { bedrooms: "3 OR 1=1" },
    { bathrooms: "2.5--" },
    { minSqft: "1500; SELECT 1" },
  ];

  for (const filters of cases) {
    assert.throws(
      () => buildListingSearchQuery(filters as any),
      /Invalid numeric filter/
    );
  }
});

test("listing security rejects malformed HOA inputs", () => {
  assert.throws(
    () => buildListingSearchQuery({
      maxHoa: "250 OR 1=1",
    } as any),
    /Invalid numeric filter/
  );
});

test("listing security rejects unauthorized SQL customization", () => {
  const cases = [
    { orderBy: "price DESC" },
    { tableName: "california_sold" },
    { rawSql: "SELECT 1" },
    { whereClause: "1=1" },
  ];

  for (const filters of cases) {
    assert.throws(
      () => buildListingSearchQuery(filters as any),
      /Unsupported property filter/
    );
  }
});

test("listing security rejects unsupported property filters", () => {
  assert.throws(
    () => buildListingSearchQuery({
      city: "Irvine",
      maxBedrooms: 5,
    } as any),
    /Unsupported property filter/
  );
});

test("listing security rejects session and retrieval metadata", () => {
  const cases = [
    { lastResults: [] },
    { page: 2 },
    { includeRemarks: true },
  ];

  for (const filters of cases) {
    assert.throws(
      () => buildListingSearchQuery(filters as any),
      /Unsupported property filter/
    );
  }
});

test("listing security rejects invalid pool values", () => {
  for (const pool of ["Unknown", "yes", "2", "", true, 1]) {
    assert.throws(
      () => buildListingSearchQuery({ pool } as any),
      /Unsupported amenity filter: pool/
    );
  }
});

test("listing security rejects invalid view values", () => {
  for (const hasView of ["Unknown", "yes", "2", "", true, 1]) {
    assert.throws(
      () => buildListingSearchQuery({ hasView } as any),
      /Unsupported amenity filter: hasView/
    );
  }
});

test("listing security rejects invalid city text", () => {
  const values = ["", "   ", "Test\nCity", "Test\0City", "a".repeat(101)];

  for (const city of values) {
    assert.throws(
      () => buildListingSearchQuery({ city }),
      /Invalid text filter: city/
    );
  }
});

test("listing security rejects invalid property type text", () => {
  const values = ["", "   ", "Test\nType", "Test\0Type", "a".repeat(101)];

  for (const propertyType of values) {
    assert.throws(
      () => buildListingSearchQuery({ propertyType }),
      /Invalid text filter: propertyType/
    );
  }
});

test("listing security rejects invalid HOA frequency text", () => {
  const values = ["", "   ", "Test\nFee", "Test\0Fee", "a".repeat(101)];

  for (const hoaFrequency of values) {
    assert.throws(
      () => buildListingSearchQuery({ hoaFrequency }),
      /Invalid text filter: hoaFrequency/
    );
  }
});

test("listing security excludes remarks by default", () => {
  const result = buildListingSearchQuery({});

  assert.ok(!result.sql.includes("L_Remarks"));
});

test("listing security respects explicit boolean remarks flags", () => {
  const standard = buildListingSearchQuery({}, 1, 10, false);
  const semantic = buildListingSearchQuery({}, 1, 10, true);
  const defaultResult = buildListingSearchQuery({});

  assert.ok(!standard.sql.includes("L_Remarks"));
  assert.match(semantic.sql, /\bL_Remarks\b/);
  assert.equal(defaultResult.sql, standard.sql);
  assert.deepEqual(standard.params, semantic.params);
});

test("listing security rejects nonboolean remarks flags", () => {
  const values = [
    "true", "false", "1", "0",
    1, 0, null, [], {},
  ];

  for (const value of values) {
    assert.throws(
      () => buildListingSearchQuery({}, 1, 10, value as any),
      /Invalid includeRemarks flag/
    );
  }
});

test("listing security isolates combined filter values", () => {
  const baseline = buildListingSearchQuery({
    city: "Irvine",
    maxPrice: 1200000,
    propertyType: "Residential",
    hoaFrequency: "Monthly",
    pool: "True",
  }, 2, 5);

  const result = buildListingSearchQuery({
    city: "Test'City",
    maxPrice: 1200000,
    propertyType: "Test;Type",
    hoaFrequency: "Test--Fee",
    pool: "True",
  }, 2, 5);

  assert.equal(result.sql, baseline.sql);
  assert.deepEqual(result.params, [
    "Test'City", 1200000, "Test;Type",
    "Test--Fee", "1", 5, 5,
  ]);
  assert.equal((result.sql.match(/\?/g) || []).length, 7);
  assert.ok(!result.sql.includes("Test"));
  assert.ok(!result.sql.includes("L_Remarks"));
});

test("listing security rejects conflicting filter ranges", () => {
  assert.throws(
    () => buildListingSearchQuery({
      minPrice: 1500000, maxPrice: 1000000,
    }),
    /Minimum price exceeds maximum price/
  );

  assert.throws(
    () => buildListingSearchQuery({
      minSqft: 3000, maxSqft: 1500,
    }),
    /Minimum sqft exceeds maximum sqft/
  );
});

test("listing security rejects combined invalid filters", () => {
  const cases = [
    { city: "Irvine", maxPrice: -1 },
    { city: "Irvine", hasView: "Unknown" },
    { city: "Irvine", rawSql: "SELECT 1" },
    { city: "Irvine", maxHoa: 0 },
  ];

  for (const filters of cases) {
    assert.throws(
      () => buildListingSearchQuery(filters as any)
    );
  }
});

test("listing security preserves original filter inputs", () => {
  const filters = Object.freeze({
    city: " Irvine ",
    pool: "True",
    hasView: "False",
  });

  const original = { ...filters };
  const result = buildListingSearchQuery(filters);

  assert.deepEqual(filters, original);
  assert.deepEqual(
    result.params, ["Irvine", "1", "0", 10, 0]
  );
  assert.ok(!result.sql.includes("L_Remarks"));
  assert.match(result.sql, /L_Status\s*=\s*"Active"/);
  assert.match(result.sql, /LIMIT\s+\?\s+OFFSET\s+\?/);
});
