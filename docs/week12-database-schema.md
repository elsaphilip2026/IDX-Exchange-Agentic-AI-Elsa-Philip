# IDX Exchange - Database Schema and Field Annotations

**Author:** Elsa Philip
**Project:** Agentic AI Engineering Capstone
**Version:** Week 12 - December 2026

## 1. Database Overview

The application integrates two complementary MLS datasets:

- rets_property: Active property listing information.
- california_sold: Historical residential sales information.

These datasets support property discovery, market analytics,
semantic search, recommendations, and pricing assessments.

This document describes verified application-level field
usage, analytical dependencies, and data quality safeguards.

Physical database constraints and column types are not
inferred from TypeScript interfaces alone.

## 2. Active Listings - rets_property

| Database Field | Business Meaning | Application Usage |
|---|---|---|
| L_ListingID | Listing identifier | Identification and sorting |
| L_DisplayId | Display identifier | Listing presentation |
| L_Address | Property address | Search result presentation |
| L_City | City | Geographic filtering |
| L_Zip | ZIP code | Location information |
| L_SystemPrice | Asking price | Price filters and ranking |
| L_Keyword2 | Bedrooms | Bedroom filters and similarity |
| LM_Dec_3 | Bathrooms | Bathroom filtering |
| LM_Int2_3 | Square footage | Size filters and recommendations |
| PhotoCount | Number of photos | Listing metadata |
| DaysOnMarket | Current listing duration | Market-time filtering |
| CumulativeDaysOnMarket | Cumulative listing duration | Extended market-time filtering |
| AssociationFee | HOA fee | Association fee filtering |
| AssociationFeeFrequency | HOA payment frequency | Fee frequency filtering |
| L_Type_ | Property type | Property category filtering |
| L_Status | Listing status | Active listing restriction |
| PoolPrivateYN | Private pool indicator | Amenity filtering |
| ViewYN | Property view indicator | Amenity filtering |
| L_Remarks | Property description | Optional semantic processing |

## 3. Historical Sales - california_sold

| Database Field | Business Meaning | Application Usage |
|---|---|---|
| ListingKey | Listing identifier | Identification and sorting |
| UnparsedAddress | Property address | Comparable property details |
| City | City | Geographic filtering |
| CloseDate | Closing date | Trends and data freshness |
| ClosePrice | Final sale price | Pricing and market analytics |
| OriginalListPrice | Original asking price | Historical listing details |
| ListPrice | Listing price | Sale-to-list ratio |
| DaysOnMarket | Listing duration | Market activity analysis |
| BedroomsTotal | Bedroom count | Comparable property details |
| BathroomsTotalInteger | Bathroom count | Comparable property details |
| LivingArea | Living area | Price per sqft and comp selection |
| PropertyType | Property category | Residential filtering |
| PropertySubType | Property subcategory | Comparable property details |
| YearBuilt | Construction year | Historical property details |

## 4. Cross-Dataset Field Mapping

| Active Listings | Historical Sales | Analytical Relationship |
|---|---|---|
| L_ListingID | ListingKey | Dataset-specific identifiers |
| L_Address | UnparsedAddress | Property address information |
| L_City | City | Geographic matching |
| L_SystemPrice | ClosePrice | Asking versus historical sale price |
| L_Keyword2 | BedroomsTotal | Bedroom characteristics |
| LM_Dec_3 | BathroomsTotalInteger | Bathroom characteristics |
| LM_Int2_3 | LivingArea | Property size comparison |
| L_Type_ | PropertyType | Property classification |
| DaysOnMarket | DaysOnMarket | Listing duration analysis |

The datasets are integrated through application-level analytical
criteria, primarily city, property category, and living area.

These mappings do not establish a verified foreign-key relationship
or guarantee identical field definitions across the datasets.

## 5. Market Analytics and Derived Metrics

| Metric | Calculation | Source Fields |
|---|---|---|
| Sold count | COUNT(*) | Qualifying historical sales |
| Average sale price | AVG(ClosePrice) | ClosePrice |
| Median sale price | Middle value of sorted prices | ClosePrice |
| Average price per sqft | AVG(ClosePrice / LivingArea) | ClosePrice, LivingArea |
| Average DOM | AVG(DaysOnMarket) | DaysOnMarket |
| Sale-to-list ratio | AVG(ClosePrice / ListPrice) x 100 | ClosePrice, ListPrice |
| Monthly sales | COUNT(*) grouped by closing month | CloseDate |
| Monthly average price | AVG(ClosePrice) by month | CloseDate, ClosePrice |
| Data coverage | MIN and MAX closing dates | CloseDate |
| Active inventory | Count of matching active listings | L_City, L_Status |

Historical analytics use residential sales with positive closing
prices and exclude future closing dates. Ratio calculations exclude
nonpositive denominators. Missing reporting months are not treated
as zero sales, and incomplete coverage is disclosed to users.

## 6. Semantic Search and AI Field Usage

Semantic search converts structured property characteristics
and natural-language descriptions into numerical embeddings.

| Input Field | Semantic Contribution |
|---|---|
| L_Type_ | Property category |
| L_City | Geographic context |
| L_Keyword2 | Bedroom characteristics |
| LM_Dec_3 | Bathroom characteristics |
| LM_Int2_3 | Property size |
| L_SystemPrice | Price context |
| L_Remarks | Descriptive features and preferences |

The validated local embedding pipeline uses all-MiniLM-L6-v2
with 384-dimensional vectors and cosine similarity ranking.

An alternative OpenAI text-embedding-3-small implementation
also exists in the codebase.

Raw MLS remarks are excluded from standard structured search
results. Semantic relevance does not guarantee feature accuracy.

## 7. Hybrid Recommendation and Pricing Validation

The recommendation engine combines structured similarity
(60 points) and semantic similarity (40 points).

| Scoring Component | Maximum Points |
|---|---:|
| Asking price similarity | 20 |
| Bedroom match | 15 |
| City match | 15 |
| Square footage similarity | 10 |
| Cosine similarity | 40 |

Comparable sales are selected from the same city, residential
category, previous six months, and within 20% of target size.

Pricing validation requires at least five qualifying sales,
positive average price per sqft, and a latest sale no older
than 90 days.

Estimated price = Average comparable price per sqft x Target sqft.

Estimates are withheld when evidence is insufficient or stale.
These heuristic estimates are not professional appraisals.

## 8. Data Quality and Validation

- Active searches restrict results to active listing status.
- Property filters and pagination are validated before execution.
- Historical sales exclude future dates and nonpositive prices.
- Pricing calculations require positive living area.
- Missing values are not automatically treated as zero.
- Incomplete historical coverage is disclosed in market reports.
- Stale comparable sales prevent unsupported price estimates.
- Semantic similarity does not guarantee factual feature matches.

## 9. Database Security and Responsible Data Usage

- Database access uses read-only permissions.
- SQL queries use parameterized inputs.
- Explicit field selection reduces unnecessary data retrieval.
- Listing alert queries enforce a maximum of 50 returned rows.
- Raw MLS remarks are excluded from standard search responses.
- Credentials and raw MLS datasets are excluded from GitHub.
- Email delivery requires authorization and explicit approval.
- Simulated delivery is distinguished from actual email delivery.

## 10. Database Usage Across Specialized Agents

| Agent | Dataset Dependency | Purpose |
|---|---|---|
| Property Search | rets_property | Search, filtering and comparison |
| Market Statistics | Both datasets | Sales trends and inventory |
| Recommendation | Both datasets | Similarity and pricing validation |
| RAG Documentation | Indexed reference documents | Field definitions and explanations |
| Email Draft | Derived search and market information | Report preparation |

Listing alerts also use active listing data and saved search criteria.

## 11. Schema Scope and Limitations

This annotation covers 19 active-listing fields and 14 historical
sales fields selected by the application.

Physical column types, nullability, indexes, primary keys,
and outgoing foreign-key constraints were verified using
read-only MySQL INFORMATION_SCHEMA queries.

The following sections document the verified physical metadata.

No raw MLS records or confidential reference documents are
included in this public documentation.

## 12. Verified Physical Database Schema

The following metadata was verified through read-only
MySQL INFORMATION_SCHEMA queries in December 2026.

| Schema Characteristic | rets_property | california_sold |
|---|---:|---:|
| Physical columns | 126 | 46 |
| Application-selected fields | 19 | 14 |
| Primary-key columns | 1 | 0 |
| BTREE indexes | 6 | 0 |
| FULLTEXT indexes | 1 | 0 |
| Outgoing foreign-key mappings | 0 | 0 |
| Nullable application-selected fields | 19 | 14 |
| Application-selected field coverage | 15.1% | 30.4% |

The combined physical schema contains 172 columns.
The application explicitly selects 33 fields across both datasets.

These counts reflect the metadata visible during verification.

## 13. Verified Column Types and Nullability

### 13.1 Active Listings - rets_property

| Column | MySQL Type | Nullable |
|---|---|---|
| L_ListingID | VARCHAR(255) | Yes |
| L_DisplayId | VARCHAR(255) | Yes |
| L_Address | VARCHAR(100) | Yes |
| L_City | VARCHAR(50) | Yes |
| L_Zip | VARCHAR(20) | Yes |
| L_SystemPrice | INT | Yes |
| L_Keyword2 | INT | Yes |
| LM_Dec_3 | DECIMAL(4,1) | Yes |
| LM_Int2_3 | INT | Yes |
| PhotoCount | INT | Yes |
| DaysOnMarket | INT | Yes |
| CumulativeDaysOnMarket | INT | Yes |
| AssociationFee | INT | Yes |
| AssociationFeeFrequency | VARCHAR(50) | Yes |
| L_Type_ | VARCHAR(50) | Yes |
| L_Status | VARCHAR(50) | Yes |
| PoolPrivateYN | VARCHAR(50) | Yes |
| ViewYN | VARCHAR(50) | Yes |
| L_Remarks | MEDIUMTEXT | Yes |

### 13.2 Historical Sales - california_sold

| Column | MySQL Type | Nullable |
|---|---|---|
| ListingKey | BIGINT | Yes |
| UnparsedAddress | VARCHAR(255) | Yes |
| City | VARCHAR(255) | Yes |
| CloseDate | VARCHAR(255) | Yes |
| ClosePrice | DOUBLE | Yes |
| OriginalListPrice | DOUBLE | Yes |
| ListPrice | DOUBLE | Yes |
| DaysOnMarket | BIGINT | Yes |
| BedroomsTotal | DOUBLE | Yes |
| BathroomsTotalInteger | DOUBLE | Yes |
| LivingArea | DOUBLE | Yes |
| PropertyType | VARCHAR(255) | Yes |
| PropertySubType | VARCHAR(255) | Yes |
| YearBuilt | DOUBLE | Yes |

## 14. Primary Keys, Indexes and Relationships

### 14.1 Active Listing Indexes

| Index Name | Column | Type | Unique |
|---|---|---|---|
| PRIMARY | id | BTREE | Yes |
| ft_remarks | L_Remarks | FULLTEXT | No |
| idx_L_City | L_City | BTREE | No |
| idx_L_DisplayId | L_DisplayId | BTREE | No |
| idx_L_ListingID | L_ListingID | BTREE | No |
| idx_L_Zip | L_Zip | BTREE | No |
| idx_rets_property_type | L_Type_ | BTREE | No |

The physical primary key is id (INT, NOT NULL).
L_ListingID is an indexed business identifier, not a primary key.

### 14.2 Historical Sales and Relationships

No declared primary key or indexes were returned for california_sold.
No outgoing foreign-key mappings were returned for either table.

Cross-dataset integration relies on application-level analytical
criteria rather than declared foreign-key relationships.

## 15. Engineering Implications and Future Improvements

| Verified Finding | Recommended Improvement |
|---|---|
| All 33 selected fields permit NULL | Strengthen runtime null validation |
| CloseDate is VARCHAR(255) | Validate dates and consider DATE migration |
| ListingKey is BIGINT | Preserve identifier precision in JavaScript |
| Historical prices use DOUBLE | Evaluate DECIMAL for monetary precision |
| Amenity indicators use VARCHAR | Normalize and validate Boolean encodings |
| Historical table has no declared primary key | Evaluate uniqueness before adding constraints |
| No historical indexes were returned | Evaluate composite indexes using query plans |
| L_ListingID is not unique by constraint | Validate business identifier uniqueness |
| Historical coverage can become stale | Introduce freshness monitoring |

Potential database improvements require DBA authorization,
representative query-plan analysis, and migration testing.

These recommendations are future enhancements, not changes
implemented during the capstone. Database access remains read-only.
