import {
  searchActiveListings,
  type ListingRow,
} from "./listing-search";

import type { PropertyFilters } from "./property-search-parser";

import {
  validateSavedSearchFilters,
} from "./saved-search-manager";

export const MAX_ALERT_QUERY_ROWS = 50;

export type AlertListingSearch = (
  filters: PropertyFilters,
  page: number,
  limit: number,
  includeRemarks: boolean
) => Promise<ListingRow[]>;

export async function retrieveAlertListings(
  filters: PropertyFilters,
  search: AlertListingSearch = searchActiveListings
): Promise<ListingRow[]> {
  const validated = validateSavedSearchFilters(filters);

  const listings = await search(
    validated,
    1,
    MAX_ALERT_QUERY_ROWS,
    false
  );

  if (!Array.isArray(listings)) {
    throw new Error("Invalid listing search response.");
  }

  if (listings.length > MAX_ALERT_QUERY_ROWS) {
    throw new Error("Listing alert query exceeded the row limit.");
  }

  return listings;
}
