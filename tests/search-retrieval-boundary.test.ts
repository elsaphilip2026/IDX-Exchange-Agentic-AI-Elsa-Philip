import { test } from "node:test";
import assert from "node:assert/strict";
import { searchActiveListings } from "../src/listing-search";
import { searchDynamicSemanticListings } from "../src/dynamic-semantic-search";

function createQuerySpy() {
  let calls = 0;

  const executeQuery = async <T>(
    _sql: string,
    _params: any[] = []
  ): Promise<T[]> => {
    calls++;
    return [];
  };

  return {
    executeQuery,
    getCalls: () => calls,
  };
}

test("structured retrieval rejects invalid numeric filters", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { maxPrice: -1 }, 1, 10, false, spy.executeQuery
    ),
    /Invalid numeric filter/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects conflicting price ranges", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { minPrice: 1500000, maxPrice: 1000000 },
      1, 10, false, spy.executeQuery
    ),
    /Minimum price exceeds maximum price/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects conflicting sqft ranges", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { minSqft: 3000, maxSqft: 1500 },
      1, 10, false, spy.executeQuery
    ),
    /Minimum sqft exceeds maximum sqft/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects unsupported filters", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { rawSql: "SELECT 1" } as any,
      1, 10, false, spy.executeQuery
    ),
    /Unsupported property filter/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects invalid amenity filters", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { pool: "Unknown" }, 1, 10, false, spy.executeQuery
    ),
    /Unsupported amenity filter/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects invalid city text", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      { city: "   " }, 1, 10, false, spy.executeQuery
    ),
    /Invalid text filter/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects invalid page numbers", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 0, 10, false, spy.executeQuery
    ),
    /Invalid search page/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects invalid retrieval limits", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 1, 101, false, spy.executeQuery
    ),
    /Invalid search limit/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects fractional page numbers", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 1.5, 10, false, spy.executeQuery
    ),
    /Invalid search page/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects fractional retrieval limits", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 1, 5.5, false, spy.executeQuery
    ),
    /Invalid search limit/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects excessive offsets", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 102, 100, false, spy.executeQuery
    ),
    /Search offset exceeds maximum/
  );

  assert.equal(spy.getCalls(), 0);
});

test("structured retrieval rejects string remarks flags", async () => {
  for (const value of ["true", "false"]) {
    const spy = createQuerySpy();

    await assert.rejects(
      () => searchActiveListings(
        {}, 1, 10, value as any, spy.executeQuery
      ),
      /Invalid includeRemarks flag/
    );

    assert.equal(spy.getCalls(), 0);
  }
});

test("structured retrieval rejects numeric remarks flags", async () => {
  for (const value of [1, 0]) {
    const spy = createQuerySpy();

    await assert.rejects(
      () => searchActiveListings(
        {}, 1, 10, value as any, spy.executeQuery
      ),
      /Invalid includeRemarks flag/
    );

    assert.equal(spy.getCalls(), 0);
  }
});

test("structured retrieval rejects null remarks flags", async () => {
  const spy = createQuerySpy();

  await assert.rejects(
    () => searchActiveListings(
      {}, 1, 10, null as any, spy.executeQuery
    ),
    /Invalid includeRemarks flag/
  );

  assert.equal(spy.getCalls(), 0);
});

function createSemanticSpy() {
  let retrievalCalls = 0;
  let embeddingCalls = 0;

  return {
    dependencies: {
      searchListings: async () => {
        retrievalCalls++;
        return [];
      },
      getEmbedding: async () => {
        embeddingCalls++;
        return [1, 0, 0];
      },
    },
    getRetrievalCalls: () => retrievalCalls,
    getEmbeddingCalls: () => embeddingCalls,
  };
}

test("semantic retrieval rejects invalid numeric filters", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", { maxPrice: -1 },
      1, 5, spy.dependencies
    ),
    /Invalid numeric filter/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects conflicting price ranges", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen",
      { minPrice: 1500000, maxPrice: 1000000 },
      1, 5, spy.dependencies
    ),
    /Minimum price exceeds maximum price/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects unsupported filters", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", { rawSql: "SELECT 1" } as any,
      1, 5, spy.dependencies
    ),
    /Unsupported property filter/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects invalid amenity filters", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", { pool: "Unknown" } as any,
      1, 5, spy.dependencies
    ),
    /Unsupported amenity filter/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects invalid city text", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", { city: "   " },
      1, 5, spy.dependencies
    ),
    /Invalid text filter/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects invalid page numbers", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, 0, 5, spy.dependencies
    ),
    /Invalid search page/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects invalid retrieval limits", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, 1, 101, spy.dependencies
    ),
    /Invalid search limit/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects fractional page numbers", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, 1.5, 5, spy.dependencies
    ),
    /Invalid search page/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects fractional retrieval limits", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, 1, 5.5, spy.dependencies
    ),
    /Invalid search limit/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects excessive offsets", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, 102, 100, spy.dependencies
    ),
    /Search offset exceeds maximum/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("semantic retrieval rejects nonfinite page numbers", async () => {
  const spy = createSemanticSpy();

  await assert.rejects(
    () => searchDynamicSemanticListings(
      "modern kitchen", {}, Infinity, 5, spy.dependencies
    ),
    /Invalid search page/
  );

  assert.equal(spy.getRetrievalCalls(), 0);
  assert.equal(spy.getEmbeddingCalls(), 0);
});

test("structured retrieval executes valid parameterized searches", async () => {
  let calls = 0;

  const executeQuery = async <T>(
    sql: string,
    params: any[] = []
  ): Promise<T[]> => {
    calls++;

    assert.match(sql, /L_City\s*=\s*\?/);
    assert.match(sql, /L_SystemPrice\s*<=\s*\?/);
    assert.ok(!sql.includes("L_Remarks"));

    assert.deepEqual(
      params, ["Irvine", 1200000, 5, 5]
    );

    return [];
  };

  const results = await searchActiveListings(
    { city: "Irvine", maxPrice: 1200000 },
    2, 5, false, executeQuery
  );

  assert.equal(calls, 1);
  assert.deepEqual(results, []);
});

test("semantic retrieval executes valid normalized searches", async () => {
  let retrievalCalls = 0;
  let embeddingCalls = 0;

  const dependencies = {
    searchListings: async (
      filters: any,
      page?: number,
      limit?: number,
      includeRemarks?: boolean
    ) => {
      retrievalCalls++;

      assert.deepEqual(filters, {
        city: "Irvine",
        pool: "1",
      });
      assert.equal(page, 1);
      assert.equal(limit, 100);
      assert.equal(includeRemarks, true);

      return [];
    },

    getEmbedding: async () => {
      embeddingCalls++;
      return [1, 0, 0];
    },
  };

  const result = await searchDynamicSemanticListings(
    "modern kitchen",
    { city: " Irvine ", pool: "True" },
    1, 5, dependencies
  );

  assert.equal(retrievalCalls, 1);
  assert.equal(embeddingCalls, 0);
  assert.equal(result.candidatePool, 0);
  assert.deepEqual(result.results, []);
});
