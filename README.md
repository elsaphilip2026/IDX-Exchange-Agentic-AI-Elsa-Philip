# IDX Exchange | Multi-Agent Real Estate AI Assistant

**Agentic AI Engineering Internship — Final Capstone Project**

Developed by **Elsa Philip**

September – December 2026

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=node.js&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-AI-black)
![OpenClaw](https://img.shields.io/badge/OpenClaw-Agentic_AI-orange)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Integration-25D366)
![Tests](https://img.shields.io/badge/Tests-695%20Passing-brightgreen)

## Executive Overview

The IDX Exchange Multi-Agent Real Estate AI Assistant
is an agentic AI system that transforms natural-language
requests into structured property searches, historical
market insights, intelligent recommendations, real estate
knowledge responses, and professional email drafts.

The platform integrates OpenClaw, TypeScript, MySQL,
local transformer embeddings, retrieval-augmented
generation (RAG), and specialized AI agents through
a shared conversational orchestration backend.

Users can interact with the assistant through a browser
interface or WhatsApp, refine property preferences across
multiple conversation turns, and combine several real
estate tasks within a single request.

The project was developed incrementally throughout
a 12-week Agentic AI engineering internship at IDX Exchange,
with an emphasis on functional reliability, responsible AI,
data protection, and human-controlled email workflows.

## Project Highlights

| Metric | Result |
|---|---|
| Development duration | 12 weeks |
| Specialized orchestration agents | 5 |
| MLS datasets integrated | 2 |
| Conversational interfaces | Browser and WhatsApp |
| Local embedding dimensions | 384 |
| Automated regression tests | 695 |
| Tests passed | 695 |
| Tests failed | 0 |
| Automated test pass rate | 100% |
| Final validation | December 17, 2026 |

Core WhatsApp workflows were verified through live
conversations. Email approval and delivery safeguards
were verified using simulated delivery. Actual SMTP
delivery was not part of the final live validation.

## Business Problem

Real estate professionals and property buyers frequently
need to navigate multiple systems to search listings,
compare properties, analyze market conditions, understand
MLS terminology, and prepare client communications.

Traditional search interfaces rely heavily on structured
filters and separate analytical tools, making complex
real estate research fragmented and time-consuming.

## Proposed Solution

The assistant provides a unified conversational interface
that coordinates specialized agents to retrieve, analyze,
and communicate real estate information.

The system combines:

- Natural-language understanding and structured query parsing.
- Context-aware conversational memory.
- Parameterized MLS database retrieval.
- Historical market analytics and comparable sales.
- Local semantic embeddings and similarity ranking.
- Hybrid property recommendation scoring.
- Retrieval-augmented knowledge generation.
- Multi-agent task orchestration.
- Human-controlled email drafting and approval workflows.

The objective is to reduce manual research effort while
maintaining transparent data limitations, controlled
access, and responsible communication safeguards.

## Core Capabilities

| Capability | Implementation |
|---|---|
| Natural-language property search | Converts conversational requests into validated MLS search filters. |
| Multi-turn memory | Retains search criteria, preferences, and previous results across conversation turns. |
| Market intelligence | Calculates historical sales statistics, monthly trends, and market indicators. |
| Comparable sales | Retrieves historical comparable properties and evaluates pricing when sufficient recent data exists. |
| Semantic property discovery | Uses local transformer embeddings and cosine similarity to rank descriptive property preferences. |
| Intelligent recommendations | Combines structured property characteristics with semantic similarity and comparable sales. |
| Property comparison | Compares selected properties using previously retrieved session results. |
| Real estate knowledge | Provides glossary definitions and document-based retrieval-augmented responses. |
| Multi-agent orchestration | Coordinates independent and dependent tasks across specialized agents. |
| WhatsApp integration | Provides authenticated conversational access through OpenClaw and a custom backend bridge. |
| Email automation | Generates professional drafts with recipient validation and approval-gated delivery controls. |

## Example Conversational Workflow

The following prompts illustrate how users can interact
with the assistant without requiring SQL knowledge.

1. Find homes in Irvine under $1.2 million.
2. Only show homes with at least three bedrooms and a pool.
3. I prefer a modern kitchen and an open floor plan.
4. Recommend homes similar to the first property.
5. Compare the first and second properties.
6. How has the Irvine housing market changed over the
   past six months?
7. What is DOM in real estate?
8. Draft an email summarizing the Irvine housing market
   over the past six months.

The assistant also supports combined requests that
coordinate multiple specialized agents within a single
conversation turn.

Example:

> Find homes in Irvine under $1.2 million and tell me
> how the housing market has changed over the past
> six months.

This request coordinates property search and market
analysis through the central orchestration layer.

## System Architecture

The platform follows a modular, layered architecture
that connects conversational interfaces, specialized
AI agents, and MLS data sources.

- Interface layer: Browser and WhatsApp.
- Communication layer: OpenClaw and Express API.
- Intelligence layer: Intent classification and orchestration.
- Context layer: Conversational session memory.
- Agent layer: Five specialized real estate agents.
- Data layer: MySQL, local embeddings, and RAG index.
- Safety layer: Authentication and approval controls.

Explore the complete end-to-end system architecture:

- [System Architecture and Technical Documentation](docs/week12-system-architecture.md)
- [Editable Mermaid Diagram](docs/week12-system-architecture.mmd)

## Specialized Agent Architecture

| Agent | Responsibilities |
|---|---|
| Property Search | Natural-language filters, active listings, pagination, semantic search, and property comparison. |
| Market Statistics | Historical sales, price trends, market indicators, and data coverage analysis. |
| Recommendation | Hybrid similarity ranking, comparable sales, and pricing assessments. |
| Knowledge and RAG | Real estate definitions, document retrieval, and source-grounded answers. |
| Email Draft | Property and market email drafting with controlled approval workflows. |

The central orchestrator coordinates these five agents
through context-aware intent classification, query
decomposition, task planning, parallel execution,
dependent execution, and response aggregation.

Conversational session memory preserves relevant
preferences and results across follow-up requests.

## Technology Stack

| Layer | Technology |
|---|---|
| Language and runtime | TypeScript, JavaScript, Node.js |
| Agentic AI framework | OpenClaw |
| Language model | OpenAI |
| Backend | Express.js |
| Database | MySQL, mysql2/promise |
| Local AI inference | Hugging Face Transformers.js |
| Embedding model | all-MiniLM-L6-v2 (384 dimensions) |
| Semantic ranking | Cosine similarity |
| Knowledge retrieval | RAG, pdf-parse |
| Email transport | Nodemailer |
| Communication | WhatsApp and browser |
| Testing | Node.js Test Runner, tsx |
| Environment | WSL2, Ubuntu, systemd |
| Version control | Git and GitHub |

## MLS Database Integration

[Database Schema and Field Annotations](docs/week12-database-schema.md)

The system integrates two complementary MLS datasets
through parameterized MySQL queries.

| Dataset | Purpose |
|---|---|
| rets_property | Active listings, property filters, semantic discovery, comparisons, and recommendations. |
| california_sold | Historical sales, market statistics, price trends, and comparable-sales assessments. |

Active listing data supports property discovery, while
historical sold data supports market intelligence and
evidence-based pricing assessments.

The system validates query inputs, bounds result sizes,
and discloses incomplete historical data coverage.

Authorized MLS database access is required to reproduce
live data functionality. Raw datasets and confidential
source documents are excluded from version control.

## AI and Machine Learning Implementation

### Semantic Property Search

Uses local all-MiniLM-L6-v2 transformer embeddings
to represent property descriptions as 384-dimensional
vectors and rank candidates using cosine similarity.

### Hybrid Recommendation Engine

Combines structured property similarity (60%) with
semantic similarity (40%). Comparable historical sales
provide additional pricing context when sufficient.

### Retrieval-Augmented Generation

Uses document chunking, local vector embeddings,
similarity-based retrieval, and source-grounded
language model generation through a restricted worker.

Semantic relevance does not guarantee property features,
and pricing assessments are not formal appraisals.

## Communication and Email Automation

### WhatsApp Integration

- OpenClaw gateway and authenticated backend bridge.
- Sender authorization and isolated conversational sessions.
- Shared orchestration backend for browser and WhatsApp.
- Live property search, recommendations, and market reports.

### Email Automation

- Professional property and market email drafting.
- Saved-search and listing-alert workflows.
- Authorized recipient validation and duplicate prevention.
- Explicit human approval before managed email delivery.
- Draft integrity verification and approval expiration.
- Separate simulated and live SMTP delivery modes.

Core WhatsApp workflows were verified live.
Email approval safeguards were verified through simulation.
Actual SMTP delivery was not tested.

## Security and Responsible AI

The system incorporates layered security safeguards:

- Parameterized SQL and validated query inputs.
- Bounded database retrieval and pagination.
- Bearer-token authentication and sender allowlisting.
- Isolated conversational sessions.
- Restricted RAG worker tools and unique session IDs.
- Recipient authorization and explicit email approval.
- SHA-256 draft integrity verification.
- Approval expiration and duplicate prevention.
- Credential and confidential dataset exclusion from Git.
- Historical data coverage and pricing disclaimers.

Email delivery is disabled by default and requires
explicit configuration and authorization.

These controls reduce operational risk but do not
constitute formal production security certification.

## Installation and Configuration

### Prerequisites

- Node.js 24 and npm.
- Git and a supported development environment.
- Authorized MySQL database access.
- OpenClaw for WhatsApp and RAG worker integration.
- Configured language model provider access.

### Local Setup

1. Clone this repository.
2. Navigate to the project directory.
3. Install dependencies using `npm install`.
4. Configure authorized database environment variables.
5. Run automated tests using `npm test`.
6. Start the application using `npm start`.
7. Access the browser interface at http://localhost:3000.

The application binds to the local loopback interface.
Avoid starting a second instance if already running.

### Environment Configuration

Configure the following components for live functionality:

- Authorized MySQL connection credentials.
- OpenClaw gateway and WhatsApp channel.
- WhatsApp bridge authentication and sender allowlist.
- Language model provider and restricted RAG worker.
- Authorized knowledge documents and local RAG index.
- Email delivery mode and recipient authorization.
- SMTP credentials only when live delivery is authorized.

Credentials, private configuration files, MLS datasets,
and generated data indexes are not distributed with
this repository.

Email delivery remains disabled unless explicitly
configured. Simulated delivery is recommended for
development and demonstrations.

## Testing and Validation

Final regression testing completed on December 17, 2026.

| Metric | Result |
|---|---|
| Total automated tests | 695 |
| Passed | 695 |
| Failed | 0 |
| Pass rate | 100% |
| Test execution time | Approximately 1.68 seconds |
| Process exit code | 0 |

Validation covers property search, session memory,
market analytics, comparable sales, semantic ranking,
recommendations, RAG, multi-agent orchestration,
WhatsApp integration, and email approval safeguards.

Additional live MLS and WhatsApp checks were performed.
Document-grounded RAG generation and managed email
delivery were validated using controlled simulations.

## Development Journey

| Week | Milestone | Documentation |
|---|---|---|
| 1 | System architecture | [Architecture](docs/week1-architecture.md) |
| 2 | Property search | [Property Search](docs/week2-property-search.md) |
| 3 | MLS database integration | [Database Integration](docs/week3-mls-database-integration.md) |
| 4 | Conversational search | [Conversational Search](docs/week4-conversational-search.md) |
| 5 | Market intelligence | [Market Statistics](docs/week5-market-statistics.md) |
| 6 | AI semantic search | [Semantic Search](docs/week6-ai-semantic-search.md) |
| 7 | Recommendation engine | [Recommendations](docs/week7-recommendation-engine.md) |
| 8 | Property comparison | [Comparison](docs/week8-property-comparison.md) |
| 9 | Multi-agent orchestration | [Orchestration](docs/week9-multi-agent-orchestration.md) |
| 10 | WhatsApp integration | [WhatsApp](docs/week10-whatsapp-communication.md) |
| 11 | Email agents and safety | [Email and Safety](docs/week11-email-agents-safety-guardrails.md) |
| 12 | Capstone integration and validation | [Final Capstone Architecture](docs/week12-system-architecture.md) |

## Project Structure

| Path | Purpose |
|---|---|
| src/ | Core application, agents, orchestration, and AI services |
| tests/ | Automated unit, integration, and regression tests |
| docs/ | Weekly technical documentation and security audit |
| plugins/ | OpenClaw WhatsApp bridge integration |
| skills/ | Agent skill definitions |
| scripts/ | Demonstration and supporting utilities |
| public/ | Browser-based chat interface |
| data/ | Local datasets, embeddings, and knowledge indexes |
| package.json | Dependencies and application commands |
| .gitignore | Sensitive file and generated data exclusions |

The data directory contains local resources and is
excluded from the public repository.

## Current Limitations and Future Enhancements

### Current Limitations

- Market insights depend on available historical sales coverage.
- Semantic ranking does not verify physical property features.
- Pricing assessments require sufficient recent comparable sales.
- Session memory is not durable across application restarts.
- Actual SMTP delivery has not been validated.
- Production-scale performance and security require further testing.

### Future Enhancements

- Persistent session storage and distributed caching.
- Expanded geographic coverage and fresher MLS data.
- Dedicated vector database and improved retrieval evaluation.
- Enhanced observability, monitoring, and deployment automation.
- Stronger runtime isolation and production security controls.
- Authorized end-to-end email delivery validation.

## Final Capstone Deliverables

| Deliverable | Documentation |
|---|---|
| GitHub repository and README | Current repository |
| Full multi-agent system architecture | [Architecture Documentation](docs/week12-system-architecture.md) |
| Architecture diagram | [Mermaid Diagram](docs/week12-system-architecture.mmd) |
| Database schema and field annotations | [Schema Annotation Document](docs/week12-database-schema.md) |
| Live WhatsApp demonstration | Completed |
| Backup demonstration video | Recorded; to be submitted separately |
| Written project reflection | [Final Reflection](docs/week12-final-reflection.md) |

The demonstration video is maintained separately from
the source repository to protect personal information
and confidential MLS data.

## Author

**Elsa Philip**

Agentic AI Engineer Intern | IDX Exchange

Master of Science in Data Science (AI Specialization)
Northwestern University

- GitHub: [elsaphilip2026](https://github.com/elsaphilip2026)
- Project duration: September - December 2026

## Acknowledgments

Developed as part of the IDX Exchange 12-week
Agentic AI Engineering Internship Program.

This capstone demonstrates the integration of agentic AI,
machine learning, real estate analytics, conversational
interfaces, and responsible AI engineering.
