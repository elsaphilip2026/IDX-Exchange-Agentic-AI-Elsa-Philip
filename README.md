# IDX Exchange Agentic AI

## Overview

This repository contains my Agentic AI internship project for IDX Exchange.

The project uses OpenClaw to build an AI-powered real estate assistant that can process natural-language property requests, interact with MLS data stored in MySQL, and communicate through messaging channels such as WhatsApp.

## Technology Stack

- OpenClaw
- MySQL
- TypeScript / JavaScript
- OpenAI
- WhatsApp
- WSL / Ubuntu
- Git & GitHub

## System Architecture

    Browser / WhatsApp
           |
           v
    Unified Express Chat API
           |
           v
    Central Multi-Agent Orchestrator
           |
           +-- Property Search Agent
           +-- Market Statistics Agent
           +-- Recommendation Agent
           +-- RAG Knowledge Agent
           +-- Email Draft Agent
           |
           v
    MySQL / Knowledge Sources / AI Models

## Key Capabilities

- Natural-language MLS property search.
- Multi-turn conversational search and session memory.
- AI-powered semantic property discovery.
- Hybrid property recommendations and comparable sales.
- Historical market statistics and price trend analysis.
- Conversational property comparisons.
- Retrieval-augmented knowledge generation.
- Professional email drafting.
- Parallel and dependent multi-agent execution.
- Live WhatsApp conversational integration.

## Final Validation

| Metric | Result |
|---|---|
| Automated tests | 245 |
| Passed | 245 |
| Failed | 0 |
| Pass rate | 100% |
| Final validation | December 16, 2026 |

Run the regression suite:

    npm test

Live WhatsApp testing demonstrated core real estate
workflows through the shared orchestration backend.

The custom authenticated bridge passed automated and
local API testing, but live bridge execution remains
unverified. Native WhatsApp session continuity also
requires further reliability improvements.

See the Week 10 documentation for full testing evidence,
deployment requirements, and known limitations.

## Project Progress

### Week 0 – Environment Setup
- OpenClaw installed and configured
- Local Gateway configured
- OpenAI model connected
- WhatsApp channel configured
- MySQL Server configured
- MLS SQL datasets imported into MySQL
- OpenClaw environment verified

### Week 1 – Architecture Fundamentals
- Architecture documentation
- OpenClaw workflow diagram
- Agent, skills, tools, memory, and channel design

### Week 2 – Natural Language Property Search
- Natural-language query parser
- Structured property filters
- MLS field mapping
- Test queries
### Week 3 – MLS Database Integration
- MySQL connection using `mysql2/promise`
- Parameterized MLS queries
- Active listing search using `rets_property`
- Sold comparable search using `california_sold`
- Pagination and property result formatting
- OpenClaw MLS property search skill
- [View Week 3 Documentation](docs/week3-mls-database-integration.md)

### Week 4 – Conversational Property Search & Session Memory
- Multi-turn conversational property search
- User session memory
- Search criteria retained across follow-up messages
- Price, bedroom, pool, and other filter refinements
- Session reset support
- Conversational search connected to the real MLS database
- Interactive terminal chatbot
- Express chat API foundation
- [View Week 4 Documentation](docs/week4-conversational-search.md)
### Week 5 - Market Statistics
- Historical sold property analysis
- Median and average sold prices
- Monthly price trends and market indicators
- Inventory and data coverage limitations
- [View Week 5 Documentation](docs/week5-market-statistics.md)

### Week 6 - AI Semantic Property Search
- Natural-language descriptive property preferences
- Local AI embeddings and semantic similarity
- Structured and semantic search integration
- [View Week 6 Documentation](docs/week6-ai-semantic-search.md)

### Week 7 - Hybrid Recommendation Engine
- Structured and semantic property similarity
- Comparable sales analysis
- Similar property recommendations
- [View Week 7 Documentation](docs/week7-recommendation-engine.md)

### Week 8 - Conversational Property Comparison
- Comparison of previously retrieved properties
- Session-based property selection
- Price, size, DOM, and HOA comparisons
- [View Week 8 Documentation](docs/week8-property-comparison.md)

### Week 9 - Multi-Agent Orchestration
- Central orchestration of five specialized agents
- Context-aware intent classification
- Mixed-intent query decomposition
- Parallel and dependent agent execution
- RAG knowledge retrieval and email drafting
- 89 passing baseline regression tests
- [View Week 9 Documentation](docs/week9-multi-agent-orchestration.md)

### Week 10 - WhatsApp Communication
- Live WhatsApp integration with the shared backend
- Unified orchestration skill
- Authenticated WhatsApp API and custom bridge implementation
- Sender-based session management and response formatting
- Dynamic market reporting periods
- 245 passing automated regression tests
- Live integration limitations documented
- [View Week 10 Documentation](docs/week10-whatsapp-communication.md)

## Data

The project uses MLS real estate datasets stored locally in MySQL.

Raw MLS data and database dump files are not included in this repository.

## Security

Credentials, API keys, database passwords, environment variables, and raw MLS data are excluded from version control.
