import { test } from "node:test";
import assert from "node:assert/strict";
import { validateSavedSearchFilters } from "../src/saved-search-manager";

test("saved search accepts maximum square footage", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      maxSqft: 3000,
    }),
    { city: "Irvine", maxSqft: 3000 }
  );
});

test("saved search accepts valid square footage range", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      minSqft: 1500,
      maxSqft: 3000,
    }),
    { city: "Irvine", minSqft: 1500, maxSqft: 3000 }
  );
});

test("saved search rejects contradictory square footage range", () => {
  assert.throws(
    () => validateSavedSearchFilters({
      city: "Irvine",
      minSqft: 3000,
      maxSqft: 1500,
    }),
    /Minimum sqft exceeds maximum sqft/
  );
});

test("saved search rejects negative maximum sqft", () => {
  assert.throws(
    () => validateSavedSearchFilters({
      city: "Irvine",
      maxSqft: -100,
    }),
    /Invalid numeric filter/
  );
});

test("saved search rejects non-finite maximum sqft", () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => validateSavedSearchFilters({
        city: "Irvine",
        maxSqft: value,
      }),
      /Invalid numeric filter/
    );
  }
});

test("saved search normalizes positive amenity preferences", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      pool: "True",
      hasView: "True",
    }),
    { city: "Irvine", pool: "1", hasView: "1" }
  );
});

test("saved search normalizes negative amenity preferences", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      pool: "False",
      hasView: "False",
    }),
    { city: "Irvine", pool: "0", hasView: "0" }
  );
});

test("saved search preserves legacy amenity values", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      pool: "1",
      hasView: "0",
    }),
    { city: "Irvine", pool: "1", hasView: "0" }
  );
});

test("saved search rejects unsupported amenity values", () => {
  for (const value of ["yes", "no", "2", "", "unknown"]) {
    for (const key of ["pool", "hasView"]) {
      assert.throws(
        () => validateSavedSearchFilters({
          city: "Irvine",
          [key]: value,
        }),
        /Unsupported amenity filter/
      );
    }
  }
});

test("saved search accepts combined sqft and amenity filters", () => {
  assert.deepEqual(
    validateSavedSearchFilters({
      city: "Irvine",
      minSqft: 1500,
      maxSqft: 3000,
      pool: "True",
      hasView: "False",
    }),
    {
      city: "Irvine",
      minSqft: 1500,
      maxSqft: 3000,
      pool: "1",
      hasView: "0",
    }
  );
});
