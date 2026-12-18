import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePropertyFilters } from "../src/property-filter-validator";

test("property validator accepts empty filters", () => {
  assert.deepEqual(validatePropertyFilters({}), {});
});

test("property validator accepts valid city and price range", () => {
  const filters = {
    city: "Irvine",
    minPrice: 500000,
    maxPrice: 1200000,
  };

  assert.deepEqual(validatePropertyFilters(filters), filters);
});

test("property validator trims text filters", () => {
  assert.deepEqual(
    validatePropertyFilters({
      city: " Irvine ",
      propertyType: " Residential ",
      hoaFrequency: " Monthly ",
    }),
    {
      city: "Irvine",
      propertyType: "Residential",
      hoaFrequency: "Monthly",
    }
  );
});

test("property validator does not mutate input filters", () => {
  const filters = Object.freeze({
    city: " Irvine ",
    pool: "True",
  });

  assert.deepEqual(validatePropertyFilters(filters), {
    city: "Irvine",
    pool: "1",
  });

  assert.equal(filters.city, " Irvine ");
  assert.equal(filters.pool, "True");
});

test("property validator rejects negative numeric filters", () => {
  const keys = [
    "minPrice", "maxPrice", "bedrooms", "bathrooms",
    "minSqft", "maxSqft", "maxDaysOnMarket",
    "maxCumulativeDaysOnMarket", "maxHoa",
  ];

  for (const key of keys) {
    assert.throws(
      () => validatePropertyFilters({ [key]: -1 }),
      /Invalid numeric filter/
    );
  }
});

test("property validator rejects non-finite numeric values", () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => validatePropertyFilters({ maxPrice: value }),
      /Invalid numeric filter/
    );
  }
});

test("property validator rejects numeric strings", () => {
  for (const value of ["1200000", "3", "0", "invalid"]) {
    assert.throws(
      () => validatePropertyFilters({ maxPrice: value }),
      /Invalid numeric filter/
    );
  }
});

test("property validator rejects invalid numeric types", () => {
  for (const value of [null, true, false, [], {}]) {
    assert.throws(
      () => validatePropertyFilters({ bedrooms: value }),
      /Invalid numeric filter/
    );
  }
});

test("property validator rejects fractional integer filters", () => {
  const keys = [
    "bedrooms",
    "minSqft",
    "maxSqft",
    "maxDaysOnMarket",
    "maxCumulativeDaysOnMarket",
  ];

  for (const key of keys) {
    assert.throws(
      () => validatePropertyFilters({ [key]: 2.5 }),
      new RegExp(`Invalid integer filter: ${key}`)
    );
  }
});

test("property validator accepts valid decimal values", () => {
  const filters = {
    bathrooms: 2.5,
    maxHoa: 250.75,
    maxPrice: 1200000.50,
  };

  assert.deepEqual(validatePropertyFilters(filters), filters);
});

test("property validator rejects unsafe numeric values", () => {
  assert.throws(
    () => validatePropertyFilters({
      maxPrice: Number.MAX_SAFE_INTEGER + 1,
    }),
    /Invalid numeric filter/
  );
});

test("property validator rejects unsupported zero restrictions", () => {
  assert.throws(
    () => validatePropertyFilters({ maxPrice: 0 }),
    /Maximum price must be greater than zero/
  );

  assert.throws(
    () => validatePropertyFilters({ maxHoa: 0 }),
    /Zero HOA filtering is not currently supported/
  );
});

test("property validator rejects contradictory price range", () => {
  assert.throws(
    () => validatePropertyFilters({
      minPrice: 2000000,
      maxPrice: 1000000,
    }),
    /Minimum price exceeds maximum price/
  );
});

test("property validator accepts equal price boundaries", () => {
  const filters = {
    minPrice: 1000000,
    maxPrice: 1000000,
  };

  assert.deepEqual(validatePropertyFilters(filters), filters);
});

test("property validator rejects contradictory sqft range", () => {
  assert.throws(
    () => validatePropertyFilters({
      minSqft: 3000,
      maxSqft: 1500,
    }),
    /Minimum sqft exceeds maximum sqft/
  );
});

test("property validator accepts equal sqft boundaries", () => {
  const filters = {
    minSqft: 2000,
    maxSqft: 2000,
  };

  assert.deepEqual(validatePropertyFilters(filters), filters);
});

test("property validator rejects empty text filters", () => {
  const keys = ["city", "propertyType", "hoaFrequency"];

  for (const key of keys) {
    for (const value of ["", " ", "   "]) {
      assert.throws(
        () => validatePropertyFilters({ [key]: value })
      );
    }
  }
});

test("property validator rejects invalid text filter types", () => {
  const keys = ["city", "propertyType", "hoaFrequency"];

  for (const key of keys) {
    for (const value of [null, 123, true, [], {}]) {
      assert.throws(
        () => validatePropertyFilters({ [key]: value })
      );
    }
  }
});

test("property validator rejects text with control characters", () => {
  const keys = ["city", "propertyType", "hoaFrequency"];

  for (const key of keys) {
    for (const value of ["A\nB", "A\rB", "A\0B", "A\tB"]) {
      assert.throws(
        () => validatePropertyFilters({ [key]: value })
      );
    }
  }
});

test("property validator enforces text length boundaries", () => {
  const keys = ["city", "propertyType", "hoaFrequency"];

  for (const key of keys) {
    const valid = { [key]: "A".repeat(100) };

    assert.deepEqual(validatePropertyFilters(valid), valid);

    assert.throws(
      () => validatePropertyFilters({
        [key]: "A".repeat(101),
      })
    );
  }
});

test("property validator normalizes positive amenity values", () => {
  for (const value of ["True", "1"]) {
    assert.deepEqual(
      validatePropertyFilters({
        pool: value,
        hasView: value,
      }),
      { pool: "1", hasView: "1" }
    );
  }
});

test("property validator normalizes negative amenity values", () => {
  for (const value of ["False", "0"]) {
    assert.deepEqual(
      validatePropertyFilters({
        pool: value,
        hasView: value,
      }),
      { pool: "0", hasView: "0" }
    );
  }
});

test("property validator rejects unsupported amenity strings", () => {
  for (const key of ["pool", "hasView"]) {
    for (const value of ["Unknown", "yes", "no", "2", "", " "]) {
      assert.throws(
        () => validatePropertyFilters({ [key]: value }),
        new RegExp(`Unsupported amenity filter: ${key}`)
      );
    }
  }
});

test("property validator rejects invalid amenity types", () => {
  for (const key of ["pool", "hasView"]) {
    for (const value of [true, false, 1, 0, null, [], {}]) {
      assert.throws(
        () => validatePropertyFilters({ [key]: value }),
        new RegExp(`Unsupported amenity filter: ${key}`)
      );
    }
  }
});

test("property validator rejects unsupported filter keys", () => {
  const keys = [
    "maxBedrooms", "orderBy", "tableName",
    "rawSql", "whereClause", "unknownFilter",
  ];

  for (const key of keys) {
    assert.throws(
      () => validatePropertyFilters({ [key]: "synthetic" }),
      /Unsupported property filter/
    );
  }
});

test("property validator rejects session metadata", () => {
  const keys = [
    "lastResults", "conversationStep",
    "semanticDescription", "page",
  ];

  for (const key of keys) {
    assert.throws(
      () => validatePropertyFilters({
        city: "Irvine",
        [key]: "synthetic",
      }),
      /Unsupported property filter/
    );
  }
});

test("property validator rejects malformed input objects", () => {
  for (const value of [
    null, undefined, [], "Irvine", 123, true,
  ]) {
    assert.throws(
      () => validatePropertyFilters(value)
    );
  }
});

test("property validator ignores inherited filter values", () => {
  const filters = Object.create({
    maxPrice: 1200000,
    bedrooms: 3,
  });

  filters.city = "Irvine";

  assert.deepEqual(
    validatePropertyFilters(filters),
    { city: "Irvine" }
  );
});
