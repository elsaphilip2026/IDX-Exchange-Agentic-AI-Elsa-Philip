import { searchActiveListings } from "./listing-search";
import { validatePagination } from "./pagination-validator";
import { validatePropertyFilters } from "./property-filter-validator";
import { getLocalEmbedding } from "./local-embeddings";
import { buildListingText } from "./listing-embeddings";
import { cosineSimilarity } from "./vector-similarity";
import type { PropertyFilters } from "./property-search-parser";

export interface SemanticSearchDependencies {
  searchListings: typeof searchActiveListings;
  getEmbedding: typeof getLocalEmbedding;
}

const defaultSemanticSearchDependencies: SemanticSearchDependencies = {
  searchListings: searchActiveListings,
  getEmbedding: getLocalEmbedding,
};

export async function searchDynamicSemanticListings(
  description: string,
  filters: PropertyFilters,
  page = 1,
  limit = 5,
  dependencies: SemanticSearchDependencies = defaultSemanticSearchDependencies
) {
  if (
    typeof description !== "string" ||
    !description.trim() ||
    description.length > 4000
  ) {
    throw new Error("Invalid semantic search description.");
  }

  description = description.trim();

  filters = validatePropertyFilters(filters);

  const { offset } = validatePagination(page, limit);

  const candidates = await dependencies.searchListings(
    filters,
    1,
    100,
    true
  );

  if (!Array.isArray(candidates) || candidates.length > 100) {
    throw new Error("Invalid semantic candidate pool.");
  }

  if (offset >= candidates.length) {
    return {
      candidatePool: candidates.length,
      results: [],
    };
  }

  const queryEmbedding = await dependencies.getEmbedding(
    description
  );

  const scored = [];

  for (const listing of candidates) {
    const listingText = buildListingText({
      L_ListingID: String(listing.L_ListingID),
      L_Address: listing.L_Address,
      L_City: listing.L_City,
      L_Type_: listing.type,
      L_Keyword2: listing.beds,
      LM_Dec_3: listing.baths,
      LM_Int2_3: listing.sqft,
      L_SystemPrice: listing.price,
      L_Remarks: listing.L_Remarks ?? null,
    });

    const embedding = await dependencies.getEmbedding(
      listingText
    );

    const score = cosineSimilarity(
      queryEmbedding,
      embedding
    );

    if (Number.isFinite(score)) {
      const { L_Remarks, ...property } = listing;

      scored.push({
        ...property,
        score,
      });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      String(a.L_ListingID).localeCompare(
        String(b.L_ListingID)
      )
  );



  return {
    candidatePool: candidates.length,
    results: scored.slice(offset, offset + limit),
  };
}
