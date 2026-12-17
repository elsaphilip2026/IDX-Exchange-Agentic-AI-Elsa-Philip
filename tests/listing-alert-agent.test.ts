import { test } from "node:test";
import assert from "node:assert/strict";

import {
  createSavedSearch,
  getSavedSearch,
  setSavedSearchActive,
  deleteSavedSearch,
  recordObservedListings,
} from "../src/saved-search-manager";

import {
  getEmailDraft,
  listEmailDrafts,
} from "../src/email-draft-manager";

import { runListingAlert } from "../src/listing-alert-agent";
import type { ListingRow } from "../src/listing-search";

import { randomUUID } from "node:crypto";

function createTestSearch() {
  return createSavedSearch({
    ownerId: `test-owner-${randomUUID()}`,
    name: "Irvine Family Homes",
    recipient: "buyer@example.com",
    filters: {
      city: "Irvine",
      maxPrice: 1200000,
      bedrooms: 3,
    },
  });
}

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

function makeRows(...ids: string[]): ListingRow[] {
  return ids.map(makeListing);
}

test("first alert check initializes baseline without email draft", async () => {
  const search = createTestSearch();

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.equal(result.baselineInitialized, true);
  assert.equal(result.matchingCount, 2);
  assert.equal(result.newListingCount, 0);
  assert.equal(result.draftId, undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);

  const stored = getSavedSearch(search.id, search.ownerId);

  assert.deepEqual(stored.observedListingIds, ["101", "102"]);
  assert.ok(stored.lastCheckedAt !== undefined);
});

test("empty first check initializes a valid baseline", async () => {
  const search = createTestSearch();

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => [] }
  );

  assert.equal(result.baselineInitialized, true);
  assert.equal(result.matchingCount, 0);
  assert.equal(result.newListingCount, 0);
  assert.equal(result.draftId, undefined);

  const stored = getSavedSearch(search.id, search.ownerId);

  assert.equal(stored.observedListingIds.length, 0);
  assert.ok(stored.lastCheckedAt !== undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("new matching listings generate a pending approval email draft", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101", "102"),
  });

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102", "103") }
  );

  assert.equal(result.baselineInitialized, false);
  assert.equal(result.matchingCount, 3);
  assert.equal(result.newListingCount, 1);
  assert.ok(result.draftId);

  const draft = getEmailDraft(result.draftId!, search.ownerId);

  assert.equal(draft.status, "pending_approval");
  assert.equal(draft.workflow, "listing-alert");
  assert.equal(draft.to, "buyer@example.com");
  assert.equal(draft.ownerId, search.ownerId);
  assert.equal(draft.approvedAt, undefined);
  assert.equal(draft.sentAt, undefined);

  assert.ok(draft.subject.includes("1 New Match"));
  assert.ok(draft.body.includes("103 Example Street"));
  assert.ok(!draft.body.includes("101 Example Street"));
  assert.ok(!draft.body.includes("102 Example Street"));

  const stored = getSavedSearch(search.id, search.ownerId);

  assert.deepEqual(
    stored.observedListingIds,
    ["101", "102", "103"]
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 1);
});

test("repeated listing checks do not generate duplicate drafts", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const firstAlert = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.ok(firstAlert.draftId);
  assert.equal(firstAlert.newListingCount, 1);

  const repeatedAlert = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.equal(repeatedAlert.newListingCount, 0);
  assert.equal(repeatedAlert.draftId, undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 1);
});

test("previously observed listings remain known after disappearing", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101", "102"),
  });

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.equal(result.newListingCount, 0);
  assert.equal(result.draftId, undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("multiple new listings generate one consolidated email draft", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    {
      search: async () =>
        makeRows("101", "102", "102", "103"),
    }
  );

  assert.equal(result.matchingCount, 3);
  assert.equal(result.newListingCount, 2);
  assert.ok(result.draftId);

  const draft = getEmailDraft(result.draftId!, search.ownerId);

  assert.equal(draft.status, "pending_approval");
  assert.ok(draft.subject.includes("2 New Matches"));
  assert.ok(draft.body.includes("102 Example Street"));
  assert.ok(draft.body.includes("103 Example Street"));

  assert.equal(
    draft.body.split("102 Example Street").length - 1,
    1
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 1);
});

test("unauthorized owner cannot execute a saved search", async () => {
  const search = createTestSearch();
  let queryCalls = 0;

  await assert.rejects(
    () => runListingAlert(search.id, "unauthorized-owner", {
      search: async () => {
        queryCalls++;
        return makeRows("101");
      },
    }),
    /Saved search not found/
  );

  assert.equal(queryCalls, 0);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
  assert.equal(listEmailDrafts("unauthorized-owner").length, 0);

  const stored = getSavedSearch(search.id, search.ownerId);
  assert.equal(stored.lastCheckedAt, undefined);
  assert.equal(stored.observedListingIds.length, 0);
});

test("inactive saved search cannot execute listing retrieval", async () => {
  const search = createTestSearch();
  let queryCalls = 0;

  setSavedSearchActive(search.id, search.ownerId, false);

  await assert.rejects(
    () => runListingAlert(search.id, search.ownerId, {
      search: async () => {
        queryCalls++;
        return makeRows("101");
      },
    }),
    /inactive/
  );

  assert.equal(queryCalls, 0);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);

  const stored = getSavedSearch(search.id, search.ownerId);
  assert.equal(stored.lastCheckedAt, undefined);
});

test("concurrent checks cannot generate duplicate alert drafts", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  let release!: () => void;
  let queryCalls = 0;

  const gate = new Promise<void>(resolve => {
    release = resolve;
  });

  const first = runListingAlert(search.id, search.ownerId, {
    search: async () => {
      queryCalls++;
      await gate;
      return makeRows("101", "102");
    },
  });

  try {
    await assert.rejects(
      () => runListingAlert(search.id, search.ownerId, {
        search: async () => {
          queryCalls++;
          return makeRows("101", "102");
        },
      }),
      /already running/
    );

    assert.equal(queryCalls, 1);
  } finally {
    release();
    await first;
  }

  const result = await first;

  assert.equal(result.newListingCount, 1);
  assert.ok(result.draftId);
  assert.equal(listEmailDrafts(search.ownerId).length, 1);

  const repeated = await runListingAlert(
    search.id, search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.equal(repeated.newListingCount, 0);
  assert.equal(repeated.draftId, undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 1);
});

test("deactivation during retrieval prevents email draft creation", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const before = getSavedSearch(search.id, search.ownerId);

  let release!: () => void;

  const gate = new Promise<void>(resolve => {
    release = resolve;
  });

  const pending = runListingAlert(search.id, search.ownerId, {
    search: async () => {
      await gate;
      return makeRows("101", "102");
    },
  });

  const rejection = assert.rejects(pending, /inactive/);

  try {
    setSavedSearchActive(search.id, search.ownerId, false);
  } finally {
    release();
    await rejection;
  }

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.active, false);
  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(after.observedListingIds, ["101"]);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("deletion during retrieval prevents email draft creation", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  let release!: () => void;

  const gate = new Promise<void>(resolve => {
    release = resolve;
  });

  const pending = runListingAlert(search.id, search.ownerId, {
    search: async () => {
      await gate;
      return makeRows("101", "102");
    },
  });

  const rejection = assert.rejects(
    pending,
    /Saved search not found/
  );

  try {
    deleteSavedSearch(
      search.id,
      search.ownerId,
      `DELETE ${search.id}`
    );
  } finally {
    release();
    await rejection;
  }

  assert.throws(
    () => getSavedSearch(search.id, search.ownerId),
    /Saved search not found/
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("database failure preserves history and permits safe recovery", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const before = getSavedSearch(search.id, search.ownerId);

  await assert.rejects(
    () => runListingAlert(search.id, search.ownerId, {
      search: async () => {
        throw new Error("Simulated database failure");
      },
    }),
    /Simulated database failure/
  );

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(
    after.observedListingIds,
    before.observedListingIds
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 0);

  const recovered = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("101", "102") }
  );

  assert.equal(recovered.newListingCount, 1);
  assert.ok(recovered.draftId);

  const draft = getEmailDraft(
    recovered.draftId!,
    search.ownerId
  );

  assert.equal(draft.status, "pending_approval");
  assert.equal(listEmailDrafts(search.ownerId).length, 1);
});

test("history capacity overflow prevents draft creation and preserves history", async () => {
  const search = createTestSearch();

  for (let batch = 0; batch < 100; batch++) {
    const ids = Array.from(
      { length: 50 },
      (_, index) => `history-${batch * 50 + index}`
    );

    recordObservedListings(
      search.id,
      search.ownerId,
      ids
    );
  }

  const before = getSavedSearch(search.id, search.ownerId);

  assert.equal(before.observedListingIds.length, 5000);

  await assert.rejects(
    () => runListingAlert(search.id, search.ownerId, {
      search: async () => makeRows("new-overflow-listing"),
    }),
    /Observed listing history limit reached/
  );

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(
    after.observedListingIds,
    before.observedListingIds
  );

  assert.equal(after.observedListingIds.length, 5000);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);

  const existing = await runListingAlert(
    search.id,
    search.ownerId,
    { search: async () => makeRows("history-0") }
  );

  assert.equal(existing.newListingCount, 0);
  assert.equal(existing.draftId, undefined);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("listing alert requests a maximum of 50 MLS rows without remarks", async () => {
  const search = createTestSearch();
  let queryCalls = 0;

  const result = await runListingAlert(
    search.id,
    search.ownerId,
    {
      search: async (filters, page, limit, includeRemarks) => {
        queryCalls++;

        assert.deepEqual(filters, search.filters);
        assert.equal(page, 1);
        assert.equal(limit, 50);
        assert.equal(includeRemarks, false);

        return Array.from(
          { length: 50 },
          (_, index) => makeListing(`listing-${index}`)
        );
      },
    }
  );

  assert.equal(queryCalls, 1);
  assert.equal(result.matchingCount, 50);
  assert.equal(result.baselineInitialized, true);
  assert.equal(result.draftId, undefined);

  const stored = getSavedSearch(search.id, search.ownerId);

  assert.equal(stored.observedListingIds.length, 50);
  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("oversized MLS results are rejected without modifying history", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const before = getSavedSearch(search.id, search.ownerId);

  await assert.rejects(
    () => runListingAlert(search.id, search.ownerId, {
      search: async () =>
        Array.from(
          { length: 51 },
          (_, index) => makeListing(`oversized-${index}`)
        ),
    })
  );

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(
    after.observedListingIds,
    before.observedListingIds
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});

test("invalid listing identifiers prevent draft creation and history changes", async () => {
  const search = createTestSearch();

  await runListingAlert(search.id, search.ownerId, {
    search: async () => makeRows("101"),
  });

  const before = getSavedSearch(search.id, search.ownerId);

  const invalidIds = [
    "",
    "   ",
    "x".repeat(129),
    "invalid\nlisting",
  ];

  for (const invalidId of invalidIds) {
    await assert.rejects(
      () => runListingAlert(search.id, search.ownerId, {
        search: async () => makeRows("101", invalidId),
      })
    );
  }

  const after = getSavedSearch(search.id, search.ownerId);

  assert.equal(after.lastCheckedAt, before.lastCheckedAt);
  assert.deepEqual(
    after.observedListingIds,
    before.observedListingIds
  );

  assert.equal(listEmailDrafts(search.ownerId).length, 0);
});
