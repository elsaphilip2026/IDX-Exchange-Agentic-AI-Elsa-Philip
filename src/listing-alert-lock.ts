const runningChecks = new Set<string>();

export async function withListingAlertLock<T>(
  searchId: string,
  operation: () => Promise<T>
): Promise<T> {
  if (
    typeof searchId !== "string" ||
    !searchId.trim() ||
    searchId.length > 128
  ) {
    throw new Error("Invalid saved-search identifier.");
  }

  if (typeof operation !== "function") {
    throw new Error("Invalid listing alert operation.");
  }

  if (runningChecks.has(searchId)) {
    throw new Error("Listing alert check already running.");
  }

  runningChecks.add(searchId);

  try {
    return await operation();
  } finally {
    runningChecks.delete(searchId);
  }
}
