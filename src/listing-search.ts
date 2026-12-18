import { query } from "./mysql";
import { validatePagination } from "./pagination-validator";
import { PropertyFilters } from "./property-search-parser";
import { validatePropertyFilters } from "./property-filter-validator";

export interface ListingRow {
  L_ListingID: string;
  L_DisplayId: string;
  L_Address: string;
  L_City: string;
  L_Zip: string;
  DaysOnMarket: number | null;
  CumulativeDaysOnMarket: number | null;
  AssociationFee: number | null;
  AssociationFeeFrequency: string | null;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  PhotoCount: number | null;
  type: string;
  status: string;
  PoolPrivateYN: string | null;
  ViewYN: string | null;
  L_Remarks?: string | null;
}

export function buildListingSearchQuery(
  filters: PropertyFilters,
  page = 1,
  limit = 10,
  includeRemarks = false
): { sql: string; params: any[] } {
  filters = validatePropertyFilters(filters);

  if (typeof includeRemarks !== "boolean") {
    throw new Error("Invalid includeRemarks flag.");
  }

  const { offset } = validatePagination(page, limit);

  let sql = `
    SELECT
      L_ListingID,
      L_DisplayId,
      L_Address,
      L_City,
      L_Zip,
      L_SystemPrice AS price,
      L_Keyword2 AS beds,
      LM_Dec_3 AS baths,
      LM_Int2_3 AS sqft,
      PhotoCount,
      DaysOnMarket,
      CumulativeDaysOnMarket,
      AssociationFee,
      AssociationFeeFrequency,
      L_Type_ AS type,
      L_Status AS status,
      PoolPrivateYN,
      ViewYN${includeRemarks ? ", L_Remarks" : ""}
    FROM rets_property
    WHERE L_Status = "Active"
  `;

  const params: any[] = [];

  if (filters.city) {
    sql += " AND L_City = ?";
    params.push(filters.city);
  }

  if (filters.minPrice !== undefined) {
    sql += " AND L_SystemPrice >= ?";
    params.push(filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    sql += " AND L_SystemPrice <= ?";
    params.push(filters.maxPrice);
  }
    if (filters.maxDaysOnMarket !== undefined) {
    sql += " AND DaysOnMarket >= 0 AND DaysOnMarket <= ?";
    params.push(filters.maxDaysOnMarket);
  }
    if (filters.maxCumulativeDaysOnMarket !== undefined) {
    sql += " AND CumulativeDaysOnMarket >= 0 AND CumulativeDaysOnMarket <= ?";
    params.push(filters.maxCumulativeDaysOnMarket);
  }
  if (filters.bedrooms !== undefined) {
    sql += " AND L_Keyword2 >= ?";
    params.push(filters.bedrooms);
  }

  if (filters.bathrooms !== undefined) {
    sql += " AND LM_Dec_3 >= ?";
    params.push(filters.bathrooms);
  }

  if (filters.minSqft !== undefined) {
    sql += " AND LM_Int2_3 >= ?";
    params.push(filters.minSqft);
  }

  if (filters.maxSqft !== undefined) {
    sql += " AND LM_Int2_3 <= ?";
    params.push(filters.maxSqft);
  }

  if (filters.propertyType) {
    sql += " AND L_Type_ = ?";
    params.push(filters.propertyType);
  }
  
  if (filters.maxHoa !== undefined) {
  sql += " AND AssociationFee <= ?";
  params.push(filters.maxHoa);
  
  }
  if (filters.hoaFrequency) {
  sql += " AND AssociationFeeFrequency = ?";
  params.push(filters.hoaFrequency);
  }
  if (filters.pool !== undefined) {
    sql += " AND PoolPrivateYN = ?";
    params.push(filters.pool);
  }

  if (filters.hasView !== undefined) {
    sql += " AND ViewYN = ?";
    params.push(filters.hasView);
  }

  sql += " ORDER BY L_SystemPrice ASC, L_ListingID ASC LIMIT ? OFFSET ?";
  params.push(limit, offset);

  return { sql, params };
}

export async function searchActiveListings(
  filters: PropertyFilters,
  page = 1,
  limit = 10,
  includeRemarks = false,
  executeQuery: typeof query = query
): Promise<ListingRow[]> {
  const { sql, params } = buildListingSearchQuery(
    filters,
    page,
    limit,
    includeRemarks
  );

  return executeQuery<ListingRow>(sql, params);
}
