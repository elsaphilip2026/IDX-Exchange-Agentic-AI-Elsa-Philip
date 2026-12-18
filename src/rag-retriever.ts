import { readFile } from "node:fs/promises";
import path from "node:path";
import { getLocalEmbedding } from "./local-embeddings.js";
import { cosineSimilarity } from "./vector-similarity.js";
import type { IndexedRagChunk } from "./rag-embedding-index.js";

export interface RagSearchResult {
  id: string;
  source: string;
  page: number | null;
  text: string;
  score: number;
}

export function validateRagIndex(
  data: unknown
): IndexedRagChunk[] {
  if (!Array.isArray(data) || data.length === 0 ||
      data.length > 10000) {
    throw new Error("Invalid RAG index capacity.");
  }

  const ids = new Set<string>();

  for (const chunk of data) {
    if (
      !chunk ||
      typeof chunk.id !== "string" ||
      !chunk.id.trim() ||
      ids.has(chunk.id) ||
      typeof chunk.source !== "string" ||
      !chunk.source.trim() ||
      typeof chunk.text !== "string" ||
      !chunk.text.trim() ||
      !Array.isArray(chunk.embedding) ||
      chunk.embedding.length !== 384 ||
      !chunk.embedding.every(Number.isFinite) ||
      !chunk.embedding.some((v: number) => v !== 0)
    ) {
      throw new Error("Invalid RAG index chunk.");
    }

    ids.add(chunk.id);
  }

  return data as IndexedRagChunk[];
}

let cachedIndex: IndexedRagChunk[] | null = null;

async function loadRagIndex(): Promise<IndexedRagChunk[]> {
  if (cachedIndex) return cachedIndex;

  const indexPath = path.resolve("data/rag-index.json");
  const contents = await readFile(indexPath, "utf8");

  cachedIndex = validateRagIndex(JSON.parse(contents));
  return cachedIndex;
}

export async function retrieveRagChunks(
  question: string,
  topK = 4
): Promise<RagSearchResult[]> {
  if (
    typeof question !== "string" ||
    question.length > 4000
  ) {
    throw new Error("Invalid RAG question.");
  }

  if (!Number.isSafeInteger(topK) || topK < 0 || topK > 20) {
    throw new Error("RAG retrieval limit must be between 0 and 20.");
  }

  question = question.trim();

  if (!question || topK === 0) {
    return [];
  }

  const index = await loadRagIndex();
  const questionEmbedding = await getLocalEmbedding(question);

  return index
    .map((chunk) => ({
      id: chunk.id,
      source: chunk.source,
      page: chunk.page,
      text: chunk.text,
      score: cosineSimilarity(questionEmbedding, chunk.embedding),
    }))
    .sort((a, b) =>
      b.score - a.score ||
      a.id.localeCompare(b.id)
    )
    .slice(0, topK);
}

async function main() {
  const question = process.argv.slice(2).join(" ");

  if (!question) {
    console.log('Usage: npx tsx src/rag-retriever.ts "Your question"');
    return;
  }

  const results = await retrieveRagChunks(question);

  console.log(`Question: ${question}`);

  for (const [index, result] of results.entries()) {
    console.log(`\nResult ${index + 1}`);
    console.log(`Source: ${result.source}`);
    console.log(`Page: ${result.page ?? "N/A"}`);
    console.log(`Similarity: ${result.score.toFixed(4)}`);
    console.log(`Text: ${result.text.slice(0, 400)}...`);
  }
}

if (process.argv[1]?.endsWith("rag-retriever.ts")) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
