export function isEmailAcceptanceConfirmed(
  result: unknown,
  expectedRecipient: string
): boolean {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    return false;
  }

  const response = result as {
    accepted?: unknown;
    rejected?: unknown;
  };

  return (
    Array.isArray(response.accepted) &&
    response.accepted.length === 1 &&
    typeof response.accepted[0] === "string" &&
    response.accepted[0] === expectedRecipient &&
    Array.isArray(response.rejected) &&
    response.rejected.length === 0
  );
}
