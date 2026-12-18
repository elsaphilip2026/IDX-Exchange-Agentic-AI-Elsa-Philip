import test from "node:test";
import assert from "node:assert/strict";
import { cosineSimilarity } from "../src/vector-similarity";
import {
  calculateRecommendationScore
} from "../src/recommendation-scoring";

test("cosine similarity calculates valid scores", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [-1, 0]), -1);
});

test("cosine similarity rejects invalid vectors", () => {
  assert.throws(() => cosineSimilarity([], []));
  assert.throws(() => cosineSimilarity([1], [1, 2]));
  assert.throws(() => cosineSimilarity([0, 0], [1, 0]));
  assert.throws(() => cosineSimilarity([NaN], [1]));
  assert.throws(() => cosineSimilarity([Infinity], [1]));
  assert.throws(() => cosineSimilarity([1e308], [1e308]));
});

const target = {
  listingId: "1001",
  price: 900000,
  beds: 3,
  city: "Irvine",
  sqft: 2000
};

test("identical property attributes receive maximum score", () => {
  const score = calculateRecommendationScore(
    target, {...target, listingId: "1002"},
    [1, 0], [1, 0]
  );
  assert.equal(score, 100);
});

test("negative semantic similarity contributes zero points", () => {
  const score = calculateRecommendationScore(
    target, target, [1, 0], [-1, 0]
  );
  assert.equal(score, 60);
});

test("missing numeric attributes do not earn similarity points", () => {
  const missing = {
    ...target, price: 0, beds: 0, sqft: 0
  };

  const score = calculateRecommendationScore(
    missing, missing, [1, 0], [1, 0]
  );

  assert.equal(score, 55);
});

import {
  searchDynamicSemanticListings
} from "../src/dynamic-semantic-search";

test("semantic search rejects invalid descriptions", async () => {
  for (const description of ["", "   ", "a".repeat(4001)]) {
    await assert.rejects(
      searchDynamicSemanticListings(description, {}),
      /Invalid semantic search description/
    );
  }
});

test("semantic search rejects oversized candidate pools", async () => {
  const dependencies = {
    searchListings: async () => Array(101).fill({}),
    getEmbedding: async () => [1, 0]
  };

  await assert.rejects(
    searchDynamicSemanticListings(
      "modern kitchen",
      {city: "Irvine"},
      1, 5, dependencies as any
    ),
    /Invalid semantic candidate pool/
  );
});

import {
  recommendSimilarListings
} from "../src/recommendation-engine";

test("recommendations reject invalid result limits", async () => {
  for (const limit of [0, -1, 21, 1.5, NaN, Infinity]) {
    await assert.rejects(
      recommendSimilarListings("1001", limit),
      /Recommendation limit/
    );
  }
});

test("recommendations reject invalid target identifiers", async () => {
  for (const id of ["", "   ", "a".repeat(101)]) {
    await assert.rejects(
      recommendSimilarListings(id),
      /Invalid target listing identifier/
    );
  }
});

import { classifyWithContext } from "../src/context-aware-intent";
import { updateSession, clearSession } from "../src/session-memory";
import { extractSemanticDescription } from "../src/semantic-preference-parser";

test("semantic parser preserves complete descriptive phrases", () => {
  assert.equal(
    extractSemanticDescription(
      "I prefer a modern kitchen and an open floor plan"
    ),
    "modern kitchen, open floor plan"
  );
});

test("semantic preferences route to search with active city", async () => {
  const user = "semantic-context-regression";

  updateSession(user, {
    city: "Irvine",
    maxPrice: 1200000,
    bedrooms: 3
  });

  try {
    const r = await classifyWithContext(
      "I prefer a modern kitchen and an open floor plan",
      user
    );
    assert.equal(r.intent, "search");
    assert.deepEqual(r.agents, ["search"]);
  } finally {
    clearSession(user);
  }
});
