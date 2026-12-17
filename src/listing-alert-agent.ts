import {
  getSavedSearch,
  recordObservedListings,
  validateObservationCapacity,
} from "./saved-search-manager";

import {
  retrieveAlertListings,
  type AlertListingSearch,
} from "./listing-alert-search";

import {
  detectNewMatchingListings,
} from "./listing-alert-detector";

import {
  buildListingAlertEmail,
} from "./listing-alert-template";

import {
  withListingAlertLock,
} from "./listing-alert-lock";

import {
  createEmailDraft,
  cancelEmailDraft,
} from "./email-draft-manager";

import type {
  ListingAlertResult,
} from "./saved-search-types";

export interface ListingAlertDependencies {
  search?: AlertListingSearch;
}

export async function runListingAlert(
  searchId: string,
  ownerId: string,
  dependencies: ListingAlertDependencies = {}
): Promise<ListingAlertResult> {
  const initial = getSavedSearch(searchId, ownerId);

  if (!initial.active) {
    throw new Error("Saved search is inactive.");
  }

  return withListingAlertLock(searchId, async () => {
    const search = getSavedSearch(searchId, ownerId);

    if (!search.active) {
      throw new Error("Saved search is inactive.");
    }

    const listings = await retrieveAlertListings(
      { ...search.filters },
      dependencies.search
    );

    const current = getSavedSearch(searchId, ownerId);

    if (!current.active) {
      throw new Error("Saved search is inactive.");
    }

    const detection = detectNewMatchingListings(
      current,
      listings
    );

    validateObservationCapacity(
      searchId,
      ownerId,
      detection.observedListingIds
    );

    if (
      detection.baselineRequired ||
      detection.newListings.length === 0
    ) {
      const updated = recordObservedListings(
        searchId,
        ownerId,
        detection.observedListingIds
      );

      return {
        savedSearchId: searchId,
        checkedAt: updated.lastCheckedAt!,
        matchingCount: detection.matchingCount,
        newListingCount: 0,
        baselineInitialized: detection.baselineRequired,
        message: detection.baselineRequired
          ? "Listing alert baseline initialized. No email draft created."
          : "No newly observed matching listings. No email draft created.",
      };
    }

    const content = buildListingAlertEmail(
      current,
      detection.newListings
    );

    const draft = createEmailDraft({
      ownerId,
      to: current.recipient,
      subject: content.subject,
      body: content.body,
      workflow: "listing-alert",
    });

    let updated;

    try {
      updated = recordObservedListings(
        searchId,
        ownerId,
        detection.observedListingIds
      );
    } catch (error) {
      cancelEmailDraft(draft.id, ownerId);
      throw error;
    }

    return {
      savedSearchId: searchId,
      checkedAt: updated.lastCheckedAt!,
      matchingCount: detection.matchingCount,
      newListingCount: detection.newListings.length,
      draftId: draft.id,
      baselineInitialized: false,
      message:
        "Listing alert email draft created. Human approval required. No email sent.",
    };
  });
}
