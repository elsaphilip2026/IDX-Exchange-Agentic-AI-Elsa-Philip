import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAmenity } from "../src/property-formatter";

test("amenity formatter recognizes positive numeric encoding", () => {
  assert.equal(formatAmenity("1"), "Yes");
});

test("amenity formatter recognizes legacy positive encoding", () => {
  assert.equal(formatAmenity("True"), "Yes");
});

test("amenity formatter recognizes negative numeric encoding", () => {
  assert.equal(formatAmenity("0"), "No");
});

test("amenity formatter recognizes legacy negative encoding", () => {
  assert.equal(formatAmenity("False"), "No");
});

test("amenity formatter preserves missing values as unknown", () => {
  for (const value of ["", null, undefined]) {
    assert.equal(formatAmenity(value), "Unknown");
  }
});

test("amenity formatter preserves unrecognized values as unknown", () => {
  for (const value of ["Unknown", "N/A", "2", " ", "invalid"]) {
    assert.equal(formatAmenity(value), "Unknown");
  }
});

import { formatListingCard } from "../src/property-formatter";
import type { ListingRow } from "../src/listing-search";

function createAmenityCard(
  pool: string | null | undefined,
  view: string | null | undefined
): string {
  return formatListingCard({
    L_Address: "123 Test Street",
    L_City: "Irvine",
    L_Zip: "92620",
    price: 950000,
    beds: 3,
    baths: 2,
    sqft: 1800,
    PhotoCount: 10,
    DaysOnMarket: 15,
    type: "Residential",
    status: "Active",
    L_DisplayId: "TEST001",
    PoolPrivateYN: pool,
    ViewYN: view,
  } as ListingRow);
}

test("property card displays confirmed positive amenities", () => {
  assert.ok(
    createAmenityCard("1", "True")
      .includes("Private Pool: Yes | View: Yes")
  );
});

test("property card displays confirmed negative amenities", () => {
  assert.ok(
    createAmenityCard("0", "False")
      .includes("Private Pool: No | View: No")
  );
});

test("property card preserves missing amenities as unknown", () => {
  assert.ok(
    createAmenityCard(null, "")
      .includes("Private Pool: Unknown | View: Unknown")
  );
  assert.ok(
    createAmenityCard(undefined, "Unknown")
      .includes("Private Pool: Unknown | View: Unknown")
  );
});

test("property card correctly displays mixed amenity values", () => {
  assert.ok(
    createAmenityCard("1", null)
      .includes("Private Pool: Yes | View: Unknown")
  );
  assert.ok(
    createAmenityCard("", "0")
      .includes("Private Pool: Unknown | View: No")
  );
});
