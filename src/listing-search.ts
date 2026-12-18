import { query } from "./mysql";
import { PropertyFilters } from "./property-search-parser";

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
  PoolPrivateYN: string;
  ViewYN: string;
  L_Remarks?: string | null;
}

export async function searchActiveListings(
  filters: PropertyFilters,
  page = 1,
  limit = 10,
  includeRemarks = false
): Promise<ListingRow[]> {
  const offset = (page - 1) * limit;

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

  if (filters.minPrice) {
    sql += " AND L_SystemPrice >= ?";
    params.push(filters.minPrice);
  }

  if (filters.maxPrice) {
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
  if (filters.bedrooms) {
    sql += " AND L_Keyword2 >= ?";
    params.push(filters.bedrooms);
  }

  if (filters.bathrooms) {
    sql += " AND LM_Dec_3 >= ?";
    params.push(filters.bathrooms);
  }

  if (filters.minSqft) {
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
  
  if (filters.maxHoa) {
  sql += " AND AssociationFee <= ?";
  params.push(filters.maxHoa);
  
  }
  if (filters.hoaFrequency) {
  sql += " AND AssociationFeeFrequency = ?";
  params.push(filters.hoaFrequency);
  }
  if (filters.pool !== undefined) {
    const value = filters.pool;

    if (!["True", "False", "1", "0"].includes(value)) {
      throw new Error("Unsupported amenity filter: pool");
    }

    sql += " AND PoolPrivateYN = ?";
    params.push(
      value === "True" || value === "1" ? "1" : "0"
    );
  }

  if (filters.hasView !== undefined) {
    const value = filters.hasView;

    if (!["True", "False", "1", "0"].includes(value)) {
      throw new Error("Unsupported amenity filter: hasView");
    }

    sql += " AND ViewYN = ?";
    params.push(
      value === "True" || value === "1" ? "1" : "0"
    );
  }

  sql += " ORDER BY L_SystemPrice ASC, L_ListingID ASC LIMIT ? OFFSET ?";
  params.push(limit, offset);

  return query<ListingRow>(sql, params);
}
