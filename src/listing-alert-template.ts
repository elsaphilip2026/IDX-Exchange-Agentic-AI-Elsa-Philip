import type { ListingRow } from "./listing-search";
import type { SavedSearch } from "./saved-search-types";

export interface ListingAlertEmailContent {
  subject: string;
  body: string;
}

function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return "Not available";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNumber(value: number | null): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "Not available";
  }

  return value.toLocaleString("en-US");
}

function safeText(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    return "Not available";
  }

  return value
    .replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, " ")
    .trim()
    .slice(0, 200);
}

function formatListing(
  listing: ListingRow,
  index: number
): string {
  return [
    `${index + 1}. ${safeText(listing.L_Address)}`,
    `   City: ${safeText(listing.L_City)}`,
    `   Listing ID: ${safeText(listing.L_ListingID)}`,
    `   Price: ${formatPrice(listing.price)}`,
    `   Bedrooms: ${formatNumber(listing.beds)}`,
    `   Bathrooms: ${formatNumber(listing.baths)}`,
    `   Living area: ${formatNumber(listing.sqft)} sq ft`,
    `   Property type: ${safeText(listing.type)}`,
    `   Days on market: ${formatNumber(listing.DaysOnMarket)}`,
    `   HOA fee: ${
      listing.AssociationFee === 0
        ? "$0"
        : formatPrice(listing.AssociationFee ?? NaN)
    }`,
    `   HOA frequency: ${safeText(listing.AssociationFeeFrequency)}`,
  ].join("\n");
}

export function buildListingAlertEmail(
  search: SavedSearch,
  listings: readonly ListingRow[]
): ListingAlertEmailContent {
  if (!search.active) {
    throw new Error("Saved search is inactive.");
  }

  if (
    !Array.isArray(listings) ||
    listings.length === 0 ||
    listings.length > 50
  ) {
    throw new Error("Invalid listing alert email batch.");
  }

  const city = safeText(search.filters.city);
  const count = listings.length;

  const subject =
    `Property Alert: ${count} New Match${count === 1 ? "" : "es"} in ${city}`;

  const body = [
    "Hello,",
    "",
    `We found ${count} newly observed matching ${
      count === 1 ? "property" : "properties"
    } for your saved search.`,
    "",
    `Saved search: ${safeText(search.name)}`,
    `Location: ${city}`,
    "",
    "MATCHING PROPERTIES",
    "",
    listings.map(formatListing).join("\n\n"),
    "",
    "IMPORTANT INFORMATION",
    "",
    "This alert monitors up to 50 lowest-priced matching active listings per check.",
    "New matches are newly observed by this saved search, not necessarily newly published listings.",
    "Property information reflects the available MLS dataset and may not represent current availability.",
    "Prices, fees and property details should be independently verified.",
    "",
    "Best regards,",
    "IDX Exchange Property Assistant",
  ].join("\n");

  return { subject, body };
}
