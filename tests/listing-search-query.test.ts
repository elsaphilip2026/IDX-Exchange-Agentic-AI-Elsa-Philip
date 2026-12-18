import { test } from "node:test";
import assert from "node:assert/strict";
import { buildListingSearchQuery } from "../src/listing-search";

test("listing query uses correct MLS table", () => {
  const { sql } = buildListingSearchQuery({});

  assert.match(sql, /FROM rets_property\b/);
});

test("listing query restricts results to active listings", () => {
  const { sql } = buildListingSearchQuery({});

  assert.match(sql, /L_Status\s*=\s*"Active"/);
});

test("listing query uses parameterized default pagination", () => {
  const { sql, params } = buildListingSearchQuery({});

  assert.match(sql, /LIMIT\s+\?\s+OFFSET\s+\?/);
  assert.deepEqual(params, [10, 0]);
});

test("listing query default placeholder count matches parameters", () => {
  const { sql, params } = buildListingSearchQuery({});

  assert.equal(
    (sql.match(/\?/g) || []).length,
    params.length
  );
});

test("listing query parameterizes city filter", () => {
  const { sql, params } = buildListingSearchQuery({
    city: "Irvine",
  });

  assert.match(sql, /L_City\s*=\s*\?/);
  assert.deepEqual(params, ["Irvine", 10, 0]);
  assert.ok(!sql.includes("Irvine"));
});

test("listing query parameterizes minimum price", () => {
  const { sql, params } = buildListingSearchQuery({
    minPrice: 500000,
  });

  assert.match(sql, /L_SystemPrice\s*>=\s*\?/);
  assert.deepEqual(params, [500000, 10, 0]);
  assert.ok(!sql.includes("500000"));
});

test("listing query parameterizes maximum price", () => {
  const { sql, params } = buildListingSearchQuery({
    maxPrice: 1200000,
  });

  assert.match(sql, /L_SystemPrice\s*<=\s*\?/);
  assert.deepEqual(params, [1200000, 10, 0]);
  assert.ok(!sql.includes("1200000"));
});

test("listing query combines city and price range", () => {
  const { sql, params } = buildListingSearchQuery({
    city: "Irvine",
    minPrice: 500000,
    maxPrice: 1200000,
  }, 2, 5);

  assert.match(sql, /L_City\s*=\s*\?/);
  assert.match(sql, /L_SystemPrice\s*>=\s*\?/);
  assert.match(sql, /L_SystemPrice\s*<=\s*\?/);

  assert.deepEqual(
    params, ["Irvine", 500000, 1200000, 5, 5]
  );

  assert.equal((sql.match(/\?/g) || []).length, 5);
  assert.ok(!sql.includes("Irvine"));
});

test("listing query parameterizes bedroom filter", () => {
  const { sql, params } = buildListingSearchQuery({
    bedrooms: 3,
  });

  assert.match(sql, /L_Keyword2\s*>=\s*\?/);
  assert.deepEqual(params, [3, 10, 0]);
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes bathroom filter", () => {
  const { sql, params } = buildListingSearchQuery({
    bathrooms: 2.5,
  });

  assert.match(sql, /LM_Dec_3\s*>=\s*\?/);
  assert.deepEqual(params, [2.5, 10, 0]);
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes minimum sqft", () => {
  const { sql, params } = buildListingSearchQuery({
    minSqft: 1500,
  });

  assert.match(sql, /LM_Int2_3\s*>=\s*\?/);
  assert.deepEqual(params, [1500, 10, 0]);
  assert.ok(!sql.includes("1500"));
});

test("listing query parameterizes maximum sqft", () => {
  const { sql, params } = buildListingSearchQuery({
    maxSqft: 3000,
  });

  assert.match(sql, /LM_Int2_3\s*<=\s*\?/);
  assert.deepEqual(params, [3000, 10, 0]);
  assert.ok(!sql.includes("3000"));
});

test("listing query parameterizes maximum DOM", () => {
  const { sql, params } = buildListingSearchQuery({
    maxDaysOnMarket: 30,
  });

  assert.match(sql, /DaysOnMarket\s*>=\s*0\b/);
  assert.match(sql, /DaysOnMarket\s*<=\s*\?/);
  assert.deepEqual(params, [30, 10, 0]);
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes maximum CDOM", () => {
  const { sql, params } = buildListingSearchQuery({
    maxCumulativeDaysOnMarket: 60,
  });

  assert.match(sql, /CumulativeDaysOnMarket\s*>=\s*0\b/);
  assert.match(sql, /CumulativeDaysOnMarket\s*<=\s*\?/);
  assert.deepEqual(params, [60, 10, 0]);
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes property type", () => {
  const { sql, params } = buildListingSearchQuery({
    propertyType: "Residential",
  });

  assert.match(sql, /L_Type_\s*=\s*\?/);
  assert.deepEqual(params, ["Residential", 10, 0]);
  assert.ok(!sql.includes("Residential"));
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query combines DOM and CDOM filters", () => {
  const { sql, params } = buildListingSearchQuery({
    maxDaysOnMarket: 30,
    maxCumulativeDaysOnMarket: 60,
  });

  assert.match(sql, /\bDaysOnMarket\s*<=\s*\?/);
  assert.match(sql, /\bCumulativeDaysOnMarket\s*<=\s*\?/);
  assert.deepEqual(params, [30, 60, 10, 0]);
  assert.equal((sql.match(/\?/g) || []).length, 4);
});

test("listing query parameterizes maximum HOA fee", () => {
  const { sql, params } = buildListingSearchQuery({
    maxHoa: 250.75,
  });

  assert.match(sql, /AssociationFee\s*<=\s*\?/);
  assert.deepEqual(params, [250.75, 10, 0]);
  assert.ok(!sql.includes("250.75"));
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes HOA frequency", () => {
  const { sql, params } = buildListingSearchQuery({
    hoaFrequency: "Monthly",
  });

  assert.match(sql, /AssociationFeeFrequency\s*=\s*\?/);
  assert.deepEqual(params, ["Monthly", 10, 0]);
  assert.ok(!sql.includes("Monthly"));
  assert.equal((sql.match(/\?/g) || []).length, 3);
});

test("listing query parameterizes private pool filter", () => {
  for (const value of ["True", "False", "1", "0"]) {
    const { sql, params } = buildListingSearchQuery({
      pool: value,
    });

    const expected =
      value === "True" || value === "1" ? "1" : "0";

    assert.match(sql, /PoolPrivateYN\s*=\s*\?/);
    assert.deepEqual(params, [expected, 10, 0]);
    assert.equal((sql.match(/\?/g) || []).length, 3);
  }
});

test("listing query parameterizes property view filter", () => {
  for (const value of ["True", "False", "1", "0"]) {
    const { sql, params } = buildListingSearchQuery({
      hasView: value,
    });

    const expected =
      value === "True" || value === "1" ? "1" : "0";

    assert.match(sql, /ViewYN\s*=\s*\?/);
    assert.deepEqual(params, [expected, 10, 0]);
    assert.equal((sql.match(/\?/g) || []).length, 3);
  }
});

test("listing query combines all supported filters", () => {
  const { sql, params } = buildListingSearchQuery({
    city: "Irvine",
    minPrice: 500000,
    maxPrice: 1200000,
    maxDaysOnMarket: 30,
    maxCumulativeDaysOnMarket: 60,
    bedrooms: 3,
    bathrooms: 2.5,
    minSqft: 1500,
    maxSqft: 3000,
    propertyType: "Residential",
    maxHoa: 250,
    hoaFrequency: "Monthly",
    pool: "True",
    hasView: "False",
  }, 2, 5);

  assert.deepEqual(params, [
    "Irvine", 500000, 1200000, 30, 60,
    3, 2.5, 1500, 3000, "Residential",
    250, "Monthly", "1", "0", 5, 5,
  ]);

  assert.equal(params.length, 16);
  assert.equal((sql.match(/\?/g) || []).length, 16);
  assert.ok(!sql.includes("L_Remarks"));
});

test("listing query preserves deterministic filter ordering", () => {
  const first = buildListingSearchQuery({
    city: "Irvine",
    maxPrice: 1200000,
    bedrooms: 3,
    pool: "True",
  });

  const second = buildListingSearchQuery({
    pool: "True",
    bedrooms: 3,
    maxPrice: 1200000,
    city: "Irvine",
  });

  assert.equal(first.sql, second.sql);
  assert.deepEqual(first.params, second.params);
  assert.deepEqual(
    first.params,
    ["Irvine", 1200000, 3, "1", 10, 0]
  );
});

test("listing query preserves SQL clause ordering", () => {
  const { sql } = buildListingSearchQuery({
    city: "Irvine",
    maxPrice: 1200000,
    bedrooms: 3,
    minSqft: 1500,
    maxHoa: 250,
    pool: "True",
  });

  const clauses = [
    'L_Status = "Active"',
    "L_City = ?",
    "L_SystemPrice <= ?",
    "L_Keyword2 >= ?",
    "LM_Int2_3 >= ?",
    "AssociationFee <= ?",
    "PoolPrivateYN = ?",
    "ORDER BY",
    "LIMIT ? OFFSET ?",
  ];

  let previous = -1;

  for (const clause of clauses) {
    const position = sql.indexOf(clause);
    assert.ok(position > previous, clause);
    previous = position;
  }
});

test("listing query uses deterministic price and ID sorting", () => {
  const { sql } = buildListingSearchQuery({});

  assert.match(
    sql,
    /ORDER BY\s+L_SystemPrice ASC,\s*L_ListingID ASC/
  );
});

test("listing query preserves sorting with filters", () => {
  const { sql } = buildListingSearchQuery({
    city: "Irvine",
    maxPrice: 1200000,
    bedrooms: 3,
  }, 2, 5);

  assert.match(
    sql,
    /ORDER BY\s+L_SystemPrice ASC,\s*L_ListingID ASC/
  );
});

test("listing query excludes remarks by default", () => {
  const result = buildListingSearchQuery({
    city: "Irvine",
  });

  assert.ok(!result.sql.includes("L_Remarks"));
});

test("listing query includes remarks only when requested", () => {
  const filters = { city: "Irvine" };

  const standard = buildListingSearchQuery(
    filters, 1, 10, false
  );

  const semantic = buildListingSearchQuery(
    filters, 1, 10, true
  );

  assert.ok(!standard.sql.includes("L_Remarks"));
  assert.match(semantic.sql, /\bL_Remarks\b/);
  assert.deepEqual(standard.params, semantic.params);
});

test("listing query calculates pagination parameters", () => {
  const cases = [
    [1, 1, 0],
    [1, 100, 0],
    [2, 5, 5],
    [3, 10, 20],
    [101, 100, 10000],
    [10001, 1, 10000],
  ];

  for (const [page, limit, offset] of cases) {
    const result = buildListingSearchQuery({}, page, limit);

    assert.deepEqual(result.params, [limit, offset]);
    assert.match(result.sql, /LIMIT\s+\?\s+OFFSET\s+\?/);
    assert.equal((result.sql.match(/\?/g) || []).length, 2);
  }
});

test("listing query preserves SQL across pagination changes", () => {
  const filters = { city: "Irvine", bedrooms: 3 };

  const first = buildListingSearchQuery(filters, 1, 5);
  const second = buildListingSearchQuery(filters, 2, 5);

  assert.equal(first.sql, second.sql);
  assert.deepEqual(first.params, ["Irvine", 3, 5, 0]);
  assert.deepEqual(second.params, ["Irvine", 3, 5, 5]);
});

test("listing query rejects invalid page values", () => {
  for (const page of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(
      () => buildListingSearchQuery({}, page, 10),
      /Invalid search page/
    );
  }
});

test("listing query rejects invalid retrieval limits", () => {
  for (const limit of [0, -1, 101, 2.5, Infinity]) {
    assert.throws(
      () => buildListingSearchQuery({}, 1, limit),
      /Invalid search limit/
    );
  }
});

test("listing query rejects excessive search offsets", () => {
  const cases = [
    [10002, 1],
    [102, 100],
    [2002, 5],
    [Number.MAX_SAFE_INTEGER, 100],
  ];

  for (const [page, limit] of cases) {
    assert.throws(
      () => buildListingSearchQuery({}, page, limit),
      /Search offset exceeds maximum/
    );
  }
});
