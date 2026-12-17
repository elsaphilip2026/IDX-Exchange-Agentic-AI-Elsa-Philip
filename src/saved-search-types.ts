import type { PropertyFilters } from "./property-search-parser";

export interface CreateSavedSearchInput {
  ownerId: string;
  name: string;
  recipient: string;
  filters: PropertyFilters;
}

export interface SavedSearch {
  readonly id: string;
  readonly ownerId: string;
  readonly name: string;
  readonly recipient: string;
  readonly filters: Readonly<PropertyFilters>;
  readonly active: boolean;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly lastCheckedAt?: number;
  readonly observedListingIds: readonly string[];
}

export interface ListingAlertResult {
  savedSearchId: string;
  checkedAt: number;
  matchingCount: number;
  newListingCount: number;
  draftId?: string;
  baselineInitialized: boolean;
  message: string;
}
