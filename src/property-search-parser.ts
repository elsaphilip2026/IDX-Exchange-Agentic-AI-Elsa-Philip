export interface PropertyFilters {
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  maxDaysOnMarket?: number;
  maxCumulativeDaysOnMarket?: number;
  bedrooms?: number;
  bathrooms?: number;
  minSqft?: number;
  maxSqft?: number;
  propertyType?: string;
  pool?: string;
  hasView?: string;
  maxHoa?: number;
  hoaFrequency?: string;
}

export function parsePropertySearch(query: string): PropertyFilters {
  const filters: PropertyFilters = {};
  const text = query.toLowerCase();

  // --------------------------------------------------
  // City
  // --------------------------------------------------
  const cityMatch = query.match(
    /\bin\s+([A-Za-z][A-Za-z\s\'-]*?)(?=\s+(?:under|below|over|above|with|without|between|minimum|maximum|min|max|less\s+than|more\s+than|at|for|having|and\s+(?:tell|show|explain|give|analyze|compare|what|whether))\b|[.!?,;]|$)/i
  );

  if (cityMatch) {
    filters.city = cityMatch[1].trim();
  }

  // --------------------------------------------------
  // Bedrooms
  // Supports:
  // 3 bedroom
  // 3-bedroom
  // 3 beds
  // 3 br
  // --------------------------------------------------
  const bedroomNumbers = [
    "zero", "one", "two", "three", "four",
    "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen",
    "fourteen", "fifteen", "sixteen",
    "seventeen", "eighteen", "nineteen", "twenty"
  ];

  const bedroomMatch = text.match(
    /\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)[\s-]*(?:bedrooms?|beds?|br)\b/
  );

  if (bedroomMatch) {
    const value = bedroomMatch[1];
    filters.bedrooms = /^\d+$/.test(value)
      ? Number(value)
      : bedroomNumbers.indexOf(value);
  }

  // --------------------------------------------------
  // Bathrooms
  // --------------------------------------------------
  const bathroomMatch = text.match(
    /(\d+(?:\.\d+)?)[\s-]*(?:bathrooms?|baths?|ba)\b/
  );

  if (bathroomMatch) {
    filters.bathrooms = Number(bathroomMatch[1]);
  }

  // --------------------------------------------------
  // HOA
  // Examples:
  // HOA under $500
  // HOA below 500
  // association fee under $400
  // max HOA $600
  // --------------------------------------------------
  const hoaMatch = text.match(
    /\b(?:hoa|association fee)\s*(?:(?:under|below|max(?:imum)?(?: of)?)\s*)?\$?([\d,.]+)\b/i
  );

  if (hoaMatch) {
    filters.maxHoa = Number(
      hoaMatch[1].replace(/,/g, "")
    );
  }
  const hoaFrequencyMatch = text.match(
  /\b(?:hoa|association fee)\b[^.!?]*?\b(?:per month|monthly|\/month|per year|annually|annual|yearly|\/year)\b/i
);

if (hoaFrequencyMatch) {
  const frequencyText = hoaFrequencyMatch[0].toLowerCase();

  filters.hoaFrequency =
    /month/.test(frequencyText) ? "Monthly" : "Annually";
}

  // Remove HOA expression before parsing property price.
  // This prevents "HOA under $500" from becoming maxPrice.
  const textWithoutHoa = text.replace(
    /\b(?:hoa|association fee)\s*(?:(?:under|below|max(?:imum)?(?: of)?)\s*)?\$?[\d,.]+\b/gi,
    ""
  );
  // Cumulative Days on Market (CDOM)
  const cdomMatch = text.match(
    /\b(under|below|less than|fewer than|max(?:imum)?(?: of)?|at most)\s*(\d+)\s*(?:cdom|cumulative days on market)\b/i
  );

  if (cdomMatch) {
    const exclusive = /^(?:under|below|less than|fewer than)$/i.test(cdomMatch[1]);

    filters.maxCumulativeDaysOnMarket =
      Number(cdomMatch[2]) - (exclusive ? 1 : 0);
  }

  // Days on Market (DOM)
  const domMatch = text.match(
    /\b(under|below|less than|fewer than|max(?:imum)?(?: of)?|at most)\s*(\d+)\s*(?:days?\s+on\s+(?:the\s+)?market|dom)\b/i
  );

  if (domMatch) {
    const exclusive = /^(?:under|below|less than|fewer than)$/i.test(domMatch[1]);

    filters.maxDaysOnMarket =
      Number(domMatch[2]) - (exclusive ? 1 : 0);
  }

  // Remove DOM and CDOM conditions before parsing price.
  const textWithoutCdom = textWithoutHoa.replace(
    /\b(?:under|below|less than|fewer than|max(?:imum)?(?: of)?|at most)\s*\d+\s*(?:cdom|cumulative days on market)\b/gi,
    ""
  );

  const textWithoutDom = textWithoutCdom.replace(
    /\b(?:under|below|less than|fewer than|max(?:imum)?(?: of)?|at most)\s*\d+\s*(?:days?\s+on\s+(?:the\s+)?market|dom)\b/gi,
    ""
  );

  const textForPrice = textWithoutDom.replace(
    /\b(?:(?:at least|at most|minimum(?: of)?|maximum(?: of)?|min|max|over|above|under|below|more than|less than)\s+)?[\d,]+\s*(?:sqft|sq ft|square feet)\b/gi,
    ""
  );

  // Maximum property price
  // --------------------------------------------------
  const priceRangeMatch = textForPrice.match(
    /\bbetween\s+\$?([\d,.]+)\s*(k|m|thousand|million)?\s+and\s+\$?([\d,.]+)\s*(k|m|thousand|million)?\b/i
  );

  if (priceRangeMatch) {
    filters.minPrice = convertNumber(
      priceRangeMatch[1],
      priceRangeMatch[2]
    );

    filters.maxPrice = convertNumber(
      priceRangeMatch[3],
      priceRangeMatch[4]
    );
  }

  const maxPriceMatch = textForPrice.match(
  /\b(?:under|below|less than|max(?:imum)?(?: of)?)\s*\$?([\d,.]+)\s*(k|m|thousand|million)?\b/i
  );

  if (maxPriceMatch) {
    filters.maxPrice = convertNumber(
      maxPriceMatch[1],
      maxPriceMatch[2]
    );
  }

  // --------------------------------------------------
  // Minimum property price
  // --------------------------------------------------
  const minPriceMatch = textForPrice.match(
  /\b(?:over|above|more than|min(?:imum)?(?: of)?)\s*\$?([\d,.]+)\s*(k|m|thousand|million)?\b/i
);

  if (minPriceMatch) {
    filters.minPrice = convertNumber(
      minPriceMatch[1],
      minPriceMatch[2]
    );
  }

  // --------------------------------------------------
  // Minimum square footage
  // --------------------------------------------------
  const maxSqftMatch = text.match(
    /\b(?:under|below|less than|at most|max(?:imum)?(?: of)?)\s*([\d,]+)\s*(?:sqft|sq ft|square feet)\b/i
  );

  if (maxSqftMatch) {
    filters.maxSqft = Number(
      maxSqftMatch[1].replace(/,/g, "")
    );
  }

  const minSqftMatch = text.match(
    /\b(?:at least|min(?:imum)?(?: of)?|over|above|more than)\s*([\d,]+)\s*(?:sqft|sq ft|square feet)\b/i
  );

  if (minSqftMatch) {
    filters.minSqft = Number(
      minSqftMatch[1].replace(/,/g, "")
    );
  } else if (!maxSqftMatch) {
    const sqftMatch = text.match(
      /([\d,]+)\s*(?:sqft|sq ft|square feet)\b/i
    );

    if (sqftMatch) {
      filters.minSqft = Number(
        sqftMatch[1].replace(/,/g, "")
      );
    }
  }

  // --------------------------------------------------
  // Property type
  // --------------------------------------------------
  const propertyTypeMap: Record<string, string> = {
    townhouse: "Townhouse",
    townhome: "Townhouse",
    condo: "Condominium",
    condominium: "Condominium",
    "single family": "SingleFamilyResidence",
    house: "SingleFamilyResidence",
    land: "UnimprovedLand"
  };

  for (const [term, mlsValue] of Object.entries(propertyTypeMap)) {
    const normalizedText = text.replace(/-/g, " ");
    const typePattern = new RegExp(
      `\\b${term}s?\\b`,
      "i"
    );

    if (typePattern.test(normalizedText)) {
      filters.propertyType = mlsValue;
      break;
    }
  }

  // --------------------------------------------------
  // Pool
  // --------------------------------------------------
  if (/\b(?:without\s+(?:a\s+)?|no\s+)pool\b/i.test(query)) {
    filters.pool = "False";
  } else if (/\bpool\b/i.test(query)) {
    filters.pool = "True";
  }

  // --------------------------------------------------
  // View
  // --------------------------------------------------
  if (/\b(?:without\s+(?:a\s+)?|no\s+)view\b/i.test(query)) {
    filters.hasView = "False";
  } else if (/\bview\b/i.test(query)) {
    filters.hasView = "True";
  }

  return filters;
}

// --------------------------------------------------
// Convert:
// 800k  -> 800000
// 1.5m  -> 1500000
// --------------------------------------------------
function convertNumber(
  value: string,
  suffix?: string
): number {
  let number = Number(
    value.replace(/,/g, "")
  );

  const normalizedSuffix = suffix?.toLowerCase();

  if (normalizedSuffix === "k" || normalizedSuffix === "thousand") {
    number *= 1_000;
  }

  if (normalizedSuffix === "m" || normalizedSuffix === "million") {
    number *= 1_000_000;
  }

  return number;
}
