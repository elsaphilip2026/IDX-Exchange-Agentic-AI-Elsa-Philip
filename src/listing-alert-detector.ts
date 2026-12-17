import type { ListingRow } from "./listing-search";
import type { SavedSearch } from "./saved-search-types";

import { MAX_ALERT_QUERY_ROWS } from "./listing-alert-search";

export interface ListingDetectionResult {
  baselineRequired: boolean;
  matchingCount: number;
  newListings: ListingRow[];
  observedListingIds: string[];
}

export function detectNewMatchingListings(
  search: SavedSearch,
  listings: readonly ListingRow[]
): ListingDetectionResult {
  if (!search.active) {
    throw new Error("Saved search is inactive.");
  }

  if (
    !Array.isArray(listings) ||
    listings.length > MAX_ALERT_QUERY_ROWS
  ) {
    throw new Error("Invalid listing detection batch.");
  }

  const knownIds = new Set(search.observedListingIds);
  const currentListings = new Map<string, ListingRow>();

  for (const listing of listings) {
    const id = listing?.L_ListingID;

    if (
      typeof id !== "string" ||
      !id.trim() ||
      id.length > 128 ||
      /[\x00-\x1f\x7f]/.test(id)
    ) {
      throw new Error("Invalid listing identifier.");
    }

    const normalizedId = id.trim();

    if (!currentListings.has(normalizedId)) {
      currentListings.set(normalizedId, {
        ...listing,
        L_ListingID: normalizedId,
      });
    }
  }

  const baselineRequired = search.lastCheckedAt === undefined;

  const newListings = baselineRequired
    ? []
    : [...currentListings.entries()]
        .filter(([id]) => !knownIds.has(id))
        .map(([, listing]) => listing);

  return {
    baselineRequired,
    matchingCount: currentListings.size,
    newListings,
    observedListingIds: [...currentListings.keys()],
  };
}
