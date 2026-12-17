---
name: property-search
description: "Parse natural-language real estate property search requests into structured MLS search filters. Use when a user asks to find homes, condos, townhouses, land, or other properties using criteria such as city, price, bedrooms, bathrooms, square footage, pool, or view."
---

## WhatsApp Unified Routing

For WhatsApp real estate conversations handled by the
IDX Exchange agent, do not execute this specialized
skill directly.

Instead, follow `skills/idx-orchestrator/SKILL.md`
and the project-level AGENTS.md routing policy.

Forward the complete original user message to the
unified backend at `http://127.0.0.1:3000/api/chat`.

Do not split requests, reconstruct search filters,
execute direct SQL, or call specialized endpoints.

Preserve the backend sessionId and return the backend
reply without independently regenerating the answer.

The remaining instructions in this skill apply to
non-WhatsApp development, testing, and internal workflows.


# Property Search

## Execution

1. Receive the user's natural-language property search request.
   - Example: "Find me a 3 bedroom house in Beverly Hills under $5m."
   - Done when the complete free-text query has been captured.

2. Parse the query using the property search parser in:
   `../../src/property-search-parser.ts`
   - Extract supported filters including city, minimum or maximum price, bedrooms, bathrooms, square footage, property type, pool, and view.
   - Done when the query has been converted into a structured filter object.

3. Map property types to MLS-compatible values.
   - house or single family -> `SingleFamilyResidence`
   - condo or condominium -> `Condominium`
   - townhouse or townhome -> `Townhouse`
   - land -> `UnimprovedLand`
   - Done when any recognized property type uses its MLS value.

4. Return the structured filter object for downstream MLS database search.
   - Do not invent filters that were not present in the user's request.
   - Done when the structured object contains only recognized search criteria.

## Verification

Validate parser behavior using:

`npx tsx tests/property-search-parser.test.ts`

The parser must successfully process at least 10 representative property-search queries before changes are considered complete.
