import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePagination } from "../src/pagination-validator";

test("pagination accepts first page", () => {
  assert.deepEqual(
    validatePagination(1, 10),
    { page: 1, limit: 10, offset: 0 }
  );
});

test("pagination calculates second page offset", () => {
  assert.deepEqual(
    validatePagination(2, 5),
    { page: 2, limit: 5, offset: 5 }
  );
});

test("pagination accepts minimum retrieval limit", () => {
  assert.deepEqual(
    validatePagination(1, 1),
    { page: 1, limit: 1, offset: 0 }
  );
});

test("pagination accepts maximum retrieval limit", () => {
  assert.deepEqual(
    validatePagination(1, 100),
    { page: 1, limit: 100, offset: 0 }
  );
});

test("pagination rejects zero page", () => {
  assert.throws(
    () => validatePagination(0, 10),
    /Invalid search page/
  );
});

test("pagination rejects negative pages", () => {
  for (const page of [-1, -10, -100]) {
    assert.throws(
      () => validatePagination(page, 10),
      /Invalid search page/
    );
  }
});

test("pagination rejects fractional pages", () => {
  for (const page of [0.5, 1.5, 2.7]) {
    assert.throws(
      () => validatePagination(page, 10),
      /Invalid search page/
    );
  }
});

test("pagination rejects non-finite pages", () => {
  for (const page of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => validatePagination(page, 10),
      /Invalid search page/
    );
  }
});

test("pagination rejects zero and negative limits", () => {
  for (const limit of [0, -1, -10, -100]) {
    assert.throws(
      () => validatePagination(1, limit),
      /Invalid search limit/
    );
  }
});

test("pagination rejects excessive retrieval limits", () => {
  for (const limit of [101, 500, 1000, 10000]) {
    assert.throws(
      () => validatePagination(1, limit),
      /Invalid search limit/
    );
  }
});

test("pagination rejects fractional retrieval limits", () => {
  for (const limit of [0.5, 1.5, 10.5, 99.9]) {
    assert.throws(
      () => validatePagination(1, limit),
      /Invalid search limit/
    );
  }
});

test("pagination rejects non-finite retrieval limits", () => {
  for (const limit of [NaN, Infinity, -Infinity]) {
    assert.throws(
      () => validatePagination(1, limit),
      /Invalid search limit/
    );
  }
});

test("pagination accepts offset below maximum", () => {
  assert.deepEqual(
    validatePagination(10000, 1),
    { page: 10000, limit: 1, offset: 9999 }
  );
});

test("pagination accepts exact maximum offset", () => {
  assert.deepEqual(
    validatePagination(10001, 1),
    { page: 10001, limit: 1, offset: 10000 }
  );
});

test("pagination rejects offset above maximum", () => {
  assert.throws(
    () => validatePagination(10002, 1),
    /Search offset exceeds maximum/
  );
});

test("pagination enforces offset across retrieval limits", () => {
  for (const limit of [1, 5, 10, 20, 50, 100]) {
    const page = 10000 / limit + 1;

    assert.equal(
      validatePagination(page, limit).offset,
      10000
    );

    assert.throws(
      () => validatePagination(page + 1, limit),
      /Search offset exceeds maximum/
    );
  }
});

test("pagination rejects unsafe numeric values", () => {
  const unsafe = Number.MAX_SAFE_INTEGER + 1;

  assert.throws(
    () => validatePagination(unsafe, 10),
    /Invalid search page/
  );

  assert.throws(
    () => validatePagination(1, unsafe),
    /Invalid search limit/
  );
});

test("pagination rejects unsafe offset calculations", () => {
  assert.throws(
    () => validatePagination(Number.MAX_SAFE_INTEGER, 100),
    /Search offset exceeds maximum/
  );
});

test("pagination rejects invalid page types", () => {
  for (const page of ["1", "10", null, undefined, true, [], {}]) {
    assert.throws(
      () => validatePagination(page as any, 10),
      /Invalid search page/
    );
  }
});

test("pagination rejects invalid limit types", () => {
  for (const limit of ["5", "100", null, undefined, true, [], {}]) {
    assert.throws(
      () => validatePagination(1, limit as any),
      /Invalid search limit/
    );
  }
});
