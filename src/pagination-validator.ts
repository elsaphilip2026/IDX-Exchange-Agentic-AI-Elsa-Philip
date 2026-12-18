export const MIN_SEARCH_PAGE = 1;

export const MIN_SEARCH_LIMIT = 1;

export const MAX_SEARCH_LIMIT = 100;

export const MAX_SEARCH_OFFSET = 10000;

export interface ValidatedPagination {
  page: number;
  limit: number;
  offset: number;
}

export function validatePagination(
  page: number,
  limit: number
): ValidatedPagination {
  if (
    !Number.isSafeInteger(page) ||
    page < MIN_SEARCH_PAGE
  ) {
    throw new Error("Invalid search page.");
  }

  if (
    !Number.isSafeInteger(limit) ||
    limit < MIN_SEARCH_LIMIT ||
    limit > MAX_SEARCH_LIMIT
  ) {
    throw new Error("Invalid search limit.");
  }

  const offset = (page - 1) * limit;

  if (
    !Number.isSafeInteger(offset) ||
    offset > MAX_SEARCH_OFFSET
  ) {
    throw new Error("Search offset exceeds maximum.");
  }

  return { page, limit, offset };
}
