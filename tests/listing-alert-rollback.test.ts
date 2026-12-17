import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import {
  createSavedSearch,
  getSavedSearch,
} from "../src/saved-search-manager";

import {
  getEmailDraft,
  listEmailDrafts,
  approveEmailDraft,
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

test(
  "post-draft history update failure cancels draft and permits safe recovery",
  async () => {
    const search = createSavedSearch({
      ownerId: `rollback-test-${randomUUID()}`,
      name: "Irvine Rollback Safety Test",
      recipient: "buyer@example.com",
      filters: {
        city: "Irvine",
        maxPrice: 1200000,
        bedrooms: 3,
      },
    });

    await runListingAlert(
      search.id,
      search.ownerId,
      {
        search: async () => [
          makeListing("101"),
        ],
      }
    );

    const before = getSavedSearch(
      search.id,
      search.ownerId
    );

    assert.deepEqual(
      before.observedListingIds,
      ["101"]
    );

    assert.equal(
      listEmailDrafts(search.ownerId).length,
      0
    );

    const originalSet = Map.prototype.set;

    const injectedError = new Error(
      "Simulated post-draft history update failure"
    );

    let failureInjected = false;
    let draftExistedBeforeFailure = false;

    Map.prototype.set = function (
      key: any,
      value: any
    ) {
      if (
        !failureInjected &&
        key === search.id &&
        value?.ownerId === search.ownerId &&
        Array.isArray(value?.observedListingIds) &&
        value.observedListingIds.includes("102")
      ) {
        const drafts = listEmailDrafts(
          search.ownerId
        );

        draftExistedBeforeFailure =
          drafts.length === 1 &&
          drafts[0].status === "pending_approval";

        failureInjected = true;

        throw injectedError;
      }

      return originalSet.call(this, key, value);
    };

    try {
      await assert.rejects(
        () => runListingAlert(
          search.id,
          search.ownerId,
          {
            search: async () => [
              makeListing("101"),
              makeListing("102"),
            ],
          }
        ),
        (error: unknown) => {
          assert.equal(error, injectedError);
          return true;
        }
      );
    } finally {
      Map.prototype.set = originalSet;
    }

    assert.equal(failureInjected, true);

    assert.equal(
      draftExistedBeforeFailure,
      true,
      "Draft must exist before history failure"
    );

    const after = getSavedSearch(
      search.id,
      search.ownerId
    );

    assert.deepEqual(
      after.observedListingIds,
      before.observedListingIds
    );

    assert.equal(
      after.lastCheckedAt,
      before.lastCheckedAt
    );

    assert.equal(
      after.updatedAt,
      before.updatedAt
    );

    const drafts = listEmailDrafts(
      search.ownerId
    );

    assert.equal(drafts.length, 1);

    const cancelled = getEmailDraft(
      drafts[0].id,
      search.ownerId
    );

    assert.equal(cancelled.status, "cancelled");
    assert.ok(cancelled.cancelledAt !== undefined);
    assert.equal(cancelled.approvedAt, undefined);
    assert.equal(cancelled.sentAt, undefined);

    assert.throws(
      () => approveEmailDraft(
        cancelled.id,
        search.ownerId,
        cancelled.contentHash,
        `APPROVE ${cancelled.id}`
      ),
      /cannot be approved/
    );

    const recovered = await runListingAlert(
      search.id,
      search.ownerId,
      {
        search: async () => [
          makeListing("101"),
          makeListing("102"),
        ],
      }
    );

    assert.equal(recovered.newListingCount, 1);
    assert.ok(recovered.draftId);

    assert.notEqual(
      recovered.draftId,
      cancelled.id
    );

    const recoveredDraft = getEmailDraft(
      recovered.draftId!,
      search.ownerId
    );

    assert.equal(
      recoveredDraft.status,
      "pending_approval"
    );

    assert.equal(
      recoveredDraft.sentAt,
      undefined
    );

    const finalSearch = getSavedSearch(
      search.id,
      search.ownerId
    );

    assert.deepEqual(
      finalSearch.observedListingIds,
      ["101", "102"]
    );

    const finalDrafts = listEmailDrafts(
      search.ownerId
    );

    assert.equal(finalDrafts.length, 2);

    assert.equal(
      finalDrafts.filter(
        draft => draft.status === "cancelled"
      ).length,
      1
    );

    assert.equal(
      finalDrafts.filter(
        draft => draft.status === "pending_approval"
      ).length,
      1
    );

    assert.ok(
      finalDrafts.every(
        draft => draft.sentAt === undefined
      )
    );
  }
);
