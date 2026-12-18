import { query } from "./mysql";

export interface SoldRow {
  ListingKey: string;
  UnparsedAddress: string;
  City: string;
  CloseDate: string;
  ClosePrice: number;
  OriginalListPrice: number;
  ListPrice: number;
  DaysOnMarket: number;
  BedroomsTotal: number;
  BathroomsTotalInteger: number;
  LivingArea: number;
  PropertyType: string;
  PropertySubType: string;
  YearBuilt: number;
}

export async function getSoldComps(
  city: string,
  months = 12
): Promise<SoldRow[]> {
  if (typeof city !== "string" || !city.trim()) {
    throw new Error("City is required");
  }

  if (!Number.isInteger(months) || months < 1 || months > 60) {
    throw new Error("Months must be between 1 and 60");
  }

  const sql = `
    SELECT
      ListingKey,
      UnparsedAddress,
      City,
      CloseDate,
      ClosePrice,
      OriginalListPrice,
      ListPrice,
      DaysOnMarket,
      BedroomsTotal,
      BathroomsTotalInteger,
      LivingArea,
      PropertyType,
      PropertySubType,
      YearBuilt
    FROM california_sold.california_sold
    WHERE City = ?
      AND CloseDate >= DATE_SUB(CURDATE(), INTERVAL ? MONTH)
      AND CloseDate <= CURDATE()
      AND ClosePrice > 0
      AND PropertyType = 'Residential'
    ORDER BY CloseDate DESC, ListingKey ASC
    LIMIT 50
  `;

  return query<SoldRow>(sql, [city.trim(), months]);
}
