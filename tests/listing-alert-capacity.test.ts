import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createSavedSearch,
  getSavedSearch,
} from "../src/saved-search-manager";

import {
  createEmailDraft,
  listEmailDrafts,
} from "../src/email-draft-manager";

import { runListingAlert } from "../src/listing-alert-agent";
import type { ListingRow } from "../src/listing-search";

function makeListing(id: string): ListingRow {
  return {
    L_ListingID: id,
    L_DisplayId: id,
    L_Address: `${id} Example Street`,
    L_City: "Irvine",
    L_Zip: "92620",
    price: 850000,
    beds: 3,
    baths: 2,
    sqft: 1500,
    type: "Condominium",
    status: "Active",
    DaysOnMarket: 12,
    CumulativeDaysOnMarket: 12,
    AssociationFee: 250,
    AssociationFeeFrequency: "Monthly",
    PhotoCount: 5,
    PoolPrivateYN: "0",
    ViewYN: "0",
  };
}

test("draft storage failure preserves saved search observation history", async () => {
  const search = createSavedSearch({
    ownerId: "capacity-test-search-owner",
    name: "Irvine Capacity Test",
    recipient: "buyer@example.com",
    filters: {
      city: "Irvine",
      maxPrice: 1200000,
      bedrooms: 3,
    },
  });

  await runListingAlert(search.id, search.ownerId, {
    search: async () => [makeListing("101")],
  });

  const before = getSavedSearch(search.id, search.ownerId);

  for (let i = 0; i < 1000; i++) {
    createEmailDraft({
      ownerId: "capacity-filler-owner",
      to: "test@example.com",
      subject: `Capacity Test ${i}`,
      body: "Simulated draft for storage capacity testing.",
      workflow: "listing-alert",
    });
  }

  await assert.rejects(
    () => runListingAlert(search.id, search.ownerId, {
      search: async () => [
        makeListing("101"),
        makeListing("102"),
      ],
    }),
    /Email draft storage capacity reached/
  );

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(
    after.observedListingIds,
    before.observedListingIds
  );

  assert.deepEqual(after.observedListingIds, ["101"]);
  assert.ok(!after.observedListingIds.includes("102"));
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});
