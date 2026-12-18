import { randomUUID } from "node:crypto";

import type {
  CreateSavedSearchInput,
  SavedSearch,
} from "./saved-search-types";

import type { PropertyFilters } from "./property-search-parser";

const MAX_SEARCHES_PER_OWNER = 20;
const MAX_TOTAL_SEARCHES = 1000;
const MAX_OBSERVED_LISTINGS = 5000;

const savedSearches = new Map<string, SavedSearch>();

function copySavedSearch(
  search: SavedSearch
): SavedSearch {
  return {
    ...search,
    filters: { ...search.filters },
    observedListingIds: [...search.observedListingIds],
  };
}

function validateOwner(ownerId: string): void {
  if (
    typeof ownerId !== "string" ||
    !ownerId.trim() ||
    ownerId.length > 256
  ) {
    throw new Error("Invalid saved-search owner.");
  }
}

function validateRecipient(recipient: string): string {
  if (typeof recipient !== "string") {
    throw new Error("Invalid alert recipient.");
  }

  const value = recipient.trim();

  if (
    value.length > 254 ||
    /[\r\n]/.test(recipient) ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(value)
  ) {
    throw new Error("Invalid alert recipient.");
  }

  return value;
}

const SUPPORTED_FILTERS = new Set([
  "city",
  "minPrice",
  "maxPrice",
  "maxDaysOnMarket",
  "maxCumulativeDaysOnMarket",
  "bedrooms",
  "bathrooms",
  "minSqft",
  "maxSqft",
  "propertyType",
  "pool",
  "hasView",
  "maxHoa",
  "hoaFrequency",
]);

const NUMERIC_FILTERS = [
  "minPrice",
  "maxPrice",
  "maxDaysOnMarket",
  "maxCumulativeDaysOnMarket",
  "bedrooms",
  "bathrooms",
  "minSqft",
  "maxSqft",
  "maxHoa",
] as const;

const STRING_FILTERS = [
  "propertyType",
  "hoaFrequency",
] as const;

export function validateSavedSearchFilters(
  filters: PropertyFilters
): PropertyFilters {
  if (
    !filters ||
    typeof filters !== "object" ||
    Array.isArray(filters)
  ) {
    throw new Error("Invalid saved-search filters.");
  }

  for (const key of Object.keys(filters)) {
    if (!SUPPORTED_FILTERS.has(key)) {
      throw new Error(`Unsupported saved-search filter: ${key}`);
    }
  }

  if (
    typeof filters.city !== "string" ||
    !filters.city.trim() ||
    filters.city.length > 100 ||
    /[\x00-\x1f\x7f]/.test(filters.city)
  ) {
    throw new Error("A valid city is required.");
  }

  const validated: PropertyFilters = {
    city: filters.city.trim(),
  };

  for (const key of NUMERIC_FILTERS) {
    const value = filters[key];

    if (value === undefined) continue;

    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0
    ) {
      throw new Error(`Invalid numeric filter: ${key}`);
    }

    validated[key] = value;
  }

  if (
    validated.minPrice !== undefined &&
    validated.maxPrice !== undefined &&
    validated.minPrice > validated.maxPrice
  ) {
    throw new Error("Minimum price exceeds maximum price.");
  }

  if (
    validated.minSqft !== undefined &&
    validated.maxSqft !== undefined &&
    validated.minSqft > validated.maxSqft
  ) {
    throw new Error("Minimum sqft exceeds maximum sqft.");
  }

  if (validated.maxPrice === 0) {
    throw new Error("Maximum price must be greater than zero.");
  }

  if (validated.maxHoa === 0) {
    throw new Error(
      "Zero HOA filtering is not currently supported."
    );
  }

  for (const key of STRING_FILTERS) {
    const value = filters[key];

    if (value === undefined) continue;

    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > 100 ||
      /[\x00-\x1f\x7f]/.test(value)
    ) {
      throw new Error(`Invalid text filter: ${key}`);
    }

    validated[key] = value.trim();
  }

  for (const key of ["pool", "hasView"] as const) {
    const value = filters[key];

    if (value === undefined) continue;

    if (!["True", "False", "1", "0"].includes(value)) {
      throw new Error(`Unsupported amenity filter: ${key}`);
    }

    validated[key] =
      value === "True" || value === "1" ? "1" : "0";
  }

  return validated;
}

export function createSavedSearch(
  input: CreateSavedSearchInput
): SavedSearch {
  validateOwner(input.ownerId);

  if (
    typeof input.name !== "string" ||
    !input.name.trim() ||
    input.name.length > 100 ||
    /[\x00-\x1f\x7f]/.test(input.name)
  ) {
    throw new Error("Invalid saved-search name.");
  }

  const recipient = validateRecipient(input.recipient);
  const filters = validateSavedSearchFilters(input.filters);

  const ownerSearchCount = [...savedSearches.values()]
    .filter(search => search.ownerId === input.ownerId)
    .length;

  if (ownerSearchCount >= MAX_SEARCHES_PER_OWNER) {
    throw new Error("Saved-search owner limit reached.");
  }

  if (savedSearches.size >= MAX_TOTAL_SEARCHES) {
    throw new Error("Total saved-search limit reached.");
  }

  const now = Date.now();

  const search: SavedSearch = {
    id: randomUUID(),
    ownerId: input.ownerId,
    name: input.name.trim(),
    recipient,
    filters,
    active: true,
    createdAt: now,
    updatedAt: now,
    observedListingIds: [],
  };

  savedSearches.set(search.id, search);

  return copySavedSearch(search);
}

function requireOwnedSavedSearch(
  searchId: string,
  ownerId: string
): SavedSearch {
  validateOwner(ownerId);

  const search = savedSearches.get(searchId);

  if (!search || search.ownerId !== ownerId) {
    throw new Error("Saved search not found.");
  }

  return search;
}

export function getSavedSearch(
  searchId: string,
  ownerId: string
): SavedSearch {
  return copySavedSearch(
    requireOwnedSavedSearch(searchId, ownerId)
  );
}

export function listSavedSearches(
  ownerId: string
): SavedSearch[] {
  validateOwner(ownerId);

  return [...savedSearches.values()]
    .filter(search => search.ownerId === ownerId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map(copySavedSearch);
}

export function setSavedSearchActive(
  searchId: string,
  ownerId: string,
  active: boolean
): SavedSearch {
  const search = requireOwnedSavedSearch(searchId, ownerId);

  if (typeof active !== "boolean") {
    throw new Error("Invalid saved-search active status.");
  }

  if (search.active === active) {
    return copySavedSearch(search);
  }

  const updated: SavedSearch = {
    ...search,
    active,
    updatedAt: Date.now(),
  };

  savedSearches.set(searchId, updated);

  return copySavedSearch(updated);
}

export function deleteSavedSearch(
  searchId: string,
  ownerId: string,
  confirmation: string
): boolean {
  const search = requireOwnedSavedSearch(searchId, ownerId);

  if (confirmation !== `DELETE ${search.id}`) {
    throw new Error(
      "Explicit saved-search deletion confirmation required."
    );
  }

  return savedSearches.delete(search.id);
}

function validateObservedListingIds(
  listingIds: readonly string[]
): string[] {
  if (
    !Array.isArray(listingIds) ||
    listingIds.length > 50
  ) {
    throw new Error("Invalid observed listing batch.");
  }

  const validated = new Set<string>();

  for (const id of listingIds) {
    if (
      typeof id !== "string" ||
      !id.trim() ||
      id.length > 128 ||
      /[\x00-\x1f\x7f]/.test(id)
    ) {
      throw new Error("Invalid observed listing ID.");
    }

    validated.add(id.trim());
  }

  return [...validated];
}

export function recordObservedListings(
  searchId: string,
  ownerId: string,
  listingIds: readonly string[]
): SavedSearch {
  const search = requireOwnedSavedSearch(searchId, ownerId);

  if (!search.active) {
    throw new Error("Saved search is inactive.");
  }

  const validatedIds = validateObservedListingIds(listingIds);

  const observedIds = new Set([
    ...search.observedListingIds,
    ...validatedIds,
  ]);

  if (observedIds.size > MAX_OBSERVED_LISTINGS) {
    throw new Error("Observed listing history limit reached.");
  }

  const now = Date.now();

  const updated: SavedSearch = {
    ...search,
    observedListingIds: [...observedIds],
    lastCheckedAt: now,
    updatedAt: now,
  };

  savedSearches.set(searchId, updated);

  return copySavedSearch(updated);
}

export function validateObservationCapacity(
  searchId: string,
  ownerId: string,
  listingIds: readonly string[]
): void {
  const search = requireOwnedSavedSearch(searchId, ownerId);

  if (!search.active) {
    throw new Error("Saved search is inactive.");
  }

  const validatedIds = validateObservedListingIds(listingIds);

  const combined = new Set([
    ...search.observedListingIds,
    ...validatedIds,
  ]);

  if (combined.size > MAX_OBSERVED_LISTINGS) {
    throw new Error("Observed listing history limit reached.");
  }
}
