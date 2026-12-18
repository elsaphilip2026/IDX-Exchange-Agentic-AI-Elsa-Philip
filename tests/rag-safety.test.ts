import test from "node:test";
import assert from "node:assert/strict";
import { chunkText } from "../src/rag-chunker";
import {
  validateRagIndex,
  retrieveRagChunks
} from "../src/rag-retriever";

test("RAG chunking preserves overlap", () => {
  assert.deepEqual(
    chunkText("abcdefghij", 6, 2),
    ["abcdef", "efghij"]
  );
});

test("RAG chunking normalizes whitespace", () => {
  assert.deepEqual(
    chunkText("  real   estate \n data  "),
    ["real estate data"]
  );
  assert.deepEqual(chunkText("   "), []);
});

test("RAG chunking rejects invalid parameters", () => {
  for (const size of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => chunkText("example", size, 0));
  }

  for (const overlap of [-1, 1.5, 600, NaN, Infinity]) {
    assert.throws(() => chunkText("example", 600, overlap));
  }
});

const validChunk = {
  id: "test-chunk-1",
  source: "test-document.pdf",
  page: 1,
  text: "Real estate market documentation.",
  embedding: Array(384).fill(0.1)
};

test("RAG index accepts valid chunks", () => {
  assert.equal(validateRagIndex([validChunk]).length, 1);
});

test("RAG index rejects invalid capacity", () => {
  assert.throws(() => validateRagIndex(null));
  assert.throws(() => validateRagIndex({}));
  assert.throws(() => validateRagIndex([]));
  assert.throws(() =>
    validateRagIndex(Array(10001).fill(validChunk))
  );
});

test("RAG index rejects duplicate identifiers", () => {
  assert.throws(() =>
    validateRagIndex([validChunk, {...validChunk}])
  );
});

test("RAG index rejects invalid embeddings", () => {
  for (const embedding of [
    [],
    [1, 2],
    Array(384).fill(0),
    Array(384).fill(NaN),
    Array(384).fill(Infinity)
  ]) {
    assert.throws(() =>
      validateRagIndex([{...validChunk, embedding}])
    );
  }
});

test("RAG index rejects missing metadata", () => {
  for (const field of ["id", "source", "text"]) {
    assert.throws(() =>
      validateRagIndex([{...validChunk, [field]: ""}])
    );
  }
});

test("RAG retrieval rejects invalid limits", async () => {
  for (const limit of [-1, 21, 1.5, NaN, Infinity]) {
    await assert.rejects(
      retrieveRagChunks("market trends", limit),
      /RAG retrieval limit/
    );
  }
});

test("RAG retrieval rejects oversized questions", async () => {
  await assert.rejects(
    retrieveRagChunks("a".repeat(4001)),
    /Invalid RAG question/
  );
});

test("RAG retrieval handles empty requests safely", async () => {
  assert.deepEqual(await retrieveRagChunks(""), []);
  assert.deepEqual(await retrieveRagChunks("   "), []);
  assert.deepEqual(await retrieveRagChunks("market", 0), []);
});
