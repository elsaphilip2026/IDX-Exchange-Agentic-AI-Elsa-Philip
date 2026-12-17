# Week 9 - Multi-Agent Orchestration

## Objective

Develop a unified multi-agent real estate assistant capable
of understanding, routing, and executing natural-language
requests across five specialized agents.

Support single-intent, mixed-intent, context-aware,
parallel, and dependent agent execution.

## Architecture

User Request
    |
    v
Express Chat API
    |
    v
Central Orchestrator
    |
    v
Context-Aware Intent Classification
    |
    v
Query Decomposition and Execution Planning
    |
    v
Specialized Agents
    |
    v
Response Aggregation and Adaptation
    |
    v
User Response

## Specialized Agents

| Agent | Responsibility |
|---|---|
| Property Search | Structured and semantic MLS property search |
| Market Statistics | Historical sales and market analysis |
| Recommendation | Hybrid property similarity and comparable sales |
| RAG Knowledge | Document-grounded real estate answers |
| Email Draft | Professional property and market email drafts |

## Implementation Files

| File | Responsibility |
|---|---|
| src/orchestrator.ts | Central agent coordination |
| src/agent-registry.ts | Specialized agent implementations |
| src/intent-classifier.ts | Intent classification |
| src/context-aware-intent.ts | Context-aware routing |
| src/query-decomposer.ts | Mixed-intent decomposition |
| src/agent-execution-planner.ts | Agent execution planning |
| src/orchestrator-response-adapter.ts | Unified API responses |
| src/session-memory.ts | Conversation state management |
| src/chat-server.ts | Express API integration |
| src/email-draft-agent.ts | Property email drafting |
| src/market-email-draft.ts | Market email drafting |
| src/recommendation-engine.ts | Property recommendations |
| src/dynamic-semantic-search.ts | Semantic property search |
| src/rag-answer-generator.ts | Knowledge retrieval |

## Implemented Features

### 1. Central Multi-Agent Orchestrator

A unified orchestration layer identifies user intent,
selects specialized agents, coordinates execution,
and combines results into a structured response.

### 2. Mixed-Intent Query Processing

The system decomposes requests containing multiple
objectives while preserving shared location context.

Example:
Find homes in Pasadena under $800,000 and tell me
whether property prices are rising.

The property-search and market-statistics agents
process their respective tasks.

### 3. Parallel Agent Execution

Independent agent tasks execute concurrently using
Promise.all, avoiding unnecessary sequential processing.

### 4. Dependent Agent Execution

Tasks requiring previous results execute sequentially.
For example, property search executes before a dependent
recommendation or email-drafting task.

Unsuccessful prerequisite tasks are handled safely.

### 5. Context-Aware Conversation Management

The system maintains conversation state to support:

- Budget, bedroom, and bathroom refinements.
- Pool and descriptive property preferences.
- Search pagination and city changes.
- Property comparisons and recommendations.
- Conversation reset.

Session memory preserves search criteria and previous
listing results across related requests.

### 6. Property Comparison and Conflict Protection

Users can compare properties by their positions in
previously returned search results.

Comparison fields include address, price, bedrooms,
bathrooms, living area, DOM, CDOM, and HOA fees.

Conflict detection prevents ambiguous requests from
replacing search results while referencing old listings.

### 7. Retrieval-Augmented Generation (RAG)

The knowledge agent retrieves relevant passages from
local real estate documentation using an embedding index.

The system generates grounded answers while preserving
available source references and database schema details.

### 8. Professional Email Drafting

The email agent generates professional drafts based on
property results, comparisons, and market statistics.

Email generation is draft-only. No emails are sent.

### 9. Unified Response Adapter

The Express API returns a consistent response containing:

- Session identifier.
- User-facing reply.
- Selected route and detected intent.
- Executed agents.
- Execution time.
- Relevant property and market metadata.

## Data Sources

| Source | Purpose |
|---|---|
| rets_property | Active MLS property listings |
| california_sold | Historical sales and comparable properties |
| Local knowledge documents | Real estate and MLS documentation |
| Local embedding index | Semantic knowledge retrieval |

Database access uses MySQL and parameterized queries.

Raw MLS datasets, credentials, and generated embedding
indexes are excluded from version control.

## Testing

The Week 9 automated regression baseline passed
89 out of 89 test-runner-reported tests.

Additional development validation covered:

- Single-intent and mixed-intent routing.
- Context-aware conversation handling.
- Independent and dependent agent execution.
- Property comparison and conflict protection.
- Semantic search and property recommendations.
- RAG knowledge retrieval.
- Professional email drafting.
- Response adaptation and failure handling.

Run the current regression suite using:

    npm test

## Current Limitations

1. Intent classification is primarily rule-based.
2. Session memory is not persistent across restarts.
3. Recommendation and semantic candidate pools are bounded.
4. Historical MLS data coverage is limited.
5. Market averages may reflect changes in property mix.
6. Email generation is draft-only.
7. Complex requests may require clarification.
8. Production-scale load testing remains outstanding.

## Future Improvements

- Persistent conversation storage.
- Improved intent classification.
- More flexible agent execution planning.
- Enhanced recommendation explanations.
- Expanded historical market data coverage.
- Agent-level monitoring and observability.
- Additional security and performance testing.

## Deliverable Summary

Week 9 established a unified orchestration architecture
connecting five specialized real estate agents.

The implementation supports mixed-intent processing,
context-aware conversations, parallel and dependent
execution, and structured API responses.

This architecture provides the foundation for the
Week 10 WhatsApp communication integration.

## GitHub

- Feature commit: 0d6f0ba
- Commit message: feat: complete Week 9 multi-agent orchestration
- Original branch: week9-multi-agent-orchestration

Documentation prepared during final project consolidation
on the Week 10 branch.
