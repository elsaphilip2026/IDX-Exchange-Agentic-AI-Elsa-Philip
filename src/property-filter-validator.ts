import type { PropertyFilters } from "./property-search-parser";

export const PROPERTY_FILTER_KEYS = [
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
] as const;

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

const INTEGER_FILTERS = new Set<string>([
  "maxDaysOnMarket",
  "maxCumulativeDaysOnMarket",
  "bedrooms",
  "minSqft",
  "maxSqft",
]);

const TEXT_FILTERS = [
  "city",
  "propertyType",
  "hoaFrequency",
] as const;

export interface PropertyFilterValidationOptions {
  requireCity?: boolean;
  rejectUnknown?: boolean;
}

export function extractPropertyFilters(
  input: unknown
): PropertyFilters {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    throw new Error("Invalid property filters.");
  }

  const source = input as Record<string, unknown>;
  const extracted: Record<string, unknown> = {};

  for (const key of PROPERTY_FILTER_KEYS) {
    if (
      Object.prototype.hasOwnProperty.call(source, key) &&
      source[key] !== undefined
    ) {
      extracted[key] = source[key];
    }
  }

  return extracted as PropertyFilters;
}

export function validateNumericPropertyFilters(
  filters: PropertyFilters
): PropertyFilters {
  const validated: PropertyFilters = {};

  for (const key of NUMERIC_FILTERS) {
    const value = filters[key];

    if (value === undefined) continue;

    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > Number.MAX_SAFE_INTEGER
    ) {
      throw new Error(`Invalid numeric filter: ${key}`);
    }

    if (
      INTEGER_FILTERS.has(key) &&
      !Number.isSafeInteger(value)
    ) {
      throw new Error(`Invalid integer filter: ${key}`);
    }

    validated[key] = value;
  }

  return validated;
}

export function validatePropertyFilterRanges(
  filters: PropertyFilters
): void {
  if (
    filters.minPrice !== undefined &&
    filters.maxPrice !== undefined &&
    filters.minPrice > filters.maxPrice
  ) {
    throw new Error("Minimum price exceeds maximum price.");
  }

  if (
    filters.minSqft !== undefined &&
    filters.maxSqft !== undefined &&
    filters.minSqft > filters.maxSqft
  ) {
    throw new Error("Minimum sqft exceeds maximum sqft.");
  }
}

export function validateNumericFilterRestrictions(
  filters: PropertyFilters
): void {
  if (filters.maxPrice === 0) {
    throw new Error("Maximum price must be greater than zero.");
  }

  if (filters.maxHoa === 0) {
    throw new Error(
      "Zero HOA filtering is not currently supported."
    );
  }
}

export function validateTextPropertyFilters(
  filters: PropertyFilters
): PropertyFilters {
  const validated: PropertyFilters = {};

  for (const key of TEXT_FILTERS) {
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

  return validated;
}

export function validateAmenityPropertyFilters(
  filters: PropertyFilters
): PropertyFilters {
  const validated: PropertyFilters = {};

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

export function validatePropertyFilters(
  input: unknown,
  options: PropertyFilterValidationOptions = {}
): PropertyFilters {
  const extracted = extractPropertyFilters(input);

  if (options.rejectUnknown !== false) {
    const supported = new Set<string>(
      PROPERTY_FILTER_KEYS
    );

    for (const key of Object.keys(input as object)) {
      if (!supported.has(key)) {
        throw new Error(
          `Unsupported property filter: ${key}`
        );
      }
    }
  }

  const validated: PropertyFilters = {
    ...validateNumericPropertyFilters(extracted),
    ...validateTextPropertyFilters(extracted),
    ...validateAmenityPropertyFilters(extracted),
  };

  validatePropertyFilterRanges(validated);
  validateNumericFilterRestrictions(validated);

  if (options.requireCity && !validated.city) {
    throw new Error("A valid city is required.");
  }

  return validated;
}
