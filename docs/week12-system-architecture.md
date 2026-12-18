# IDX Exchange - End-to-End System Architecture

**Author:** Elsa Philip
**Project:** Agentic AI Engineering Capstone
**Version:** Week 12 - December 2026

## 1. Architecture Overview

The IDX Exchange Multi-Agent Real Estate AI Assistant
integrates conversational interfaces, specialized agents,
machine learning, knowledge retrieval, and MLS analytics.

The architecture follows a modular design with separate
communication, orchestration, intelligence, data access,
and security responsibilities.

This document describes the final integrated system
developed throughout the 12-week internship, including
operational workflows and supporting capabilities.

## 2. Complete System Architecture

```mermaid
flowchart TD
    subgraph UI["1. Communication Interfaces"]
        WEB["Browser Chat Interface"]
        WA["WhatsApp"]
        GW["OpenClaw Gateway"]
        BRIDGE["Authenticated WhatsApp Bridge"]
        WA <--> GW
        GW <--> BRIDGE
    end

    subgraph API["2. Backend and Session Management"]
        SERVER["Express.js Backend"]
        ROUTER["WhatsApp Router and Handler"]
        SESSION["Conversational Session Memory"]
    end
    WEB <--> SERVER
    BRIDGE <--> ROUTER
    ROUTER --> INTENT

    subgraph ORCH["3. Multi-Agent Orchestration"]
        INTENT["Context-Aware Intent Classification"]
        DECOMP["Query Decomposition"]
        PLAN["Task Execution Planner"]
        EXEC["Agent Orchestrator"]
        REG["Agent Registry"]
        AGG["Response Aggregation"]
        INTENT --> DECOMP --> PLAN --> EXEC
        REG --> EXEC
        EXEC --> AGG
    end

    SERVER --> INTENT
    SESSION <--> INTENT
    SESSION <--> EXEC
    AGG --> SERVER

    subgraph AGENTS["4. Specialized AI Agents"]
        SEARCH["Property Search Agent"]
        MARKET["Market Statistics Agent"]
        REC["Recommendation Agent"]
        RAG["Knowledge and RAG Agent"]
        EMAIL["Email Draft Agent"]
    end

    EXEC <--> SEARCH
    EXEC <--> MARKET
    EXEC <--> REC
    EXEC <--> RAG
    EXEC <--> EMAIL

    subgraph MLS["5. Property and Market Intelligence"]
        FILTER["Property Parser and Filter Validation"]
        LISTING["Active Listing Search and Pagination"]
        COMPARE["Property Comparison"]
        STATS["Market Statistics and Coverage Analysis"]
        COMPS["Comparable Sales and Pricing Assessment"]
    end

    SEARCH --> FILTER --> LISTING
    SEARCH --> COMPARE
    SESSION --> COMPARE
    MARKET --> STATS
    REC --> COMPS

    subgraph DB["6. MySQL Data Layer"]
        ACTIVE[("rets_property")]
        SOLD[("california_sold")]
    end

    LISTING --> ACTIVE
    STATS --> ACTIVE
    STATS --> SOLD
    COMPS --> SOLD

    subgraph ML["7. AI and Machine Learning"]
        SEMANTIC["Dynamic Semantic Search"]
        EMBED["Local MiniLM Transformer"]
        VECTOR["384-Dimensional Embeddings"]
        COSINE["Cosine Similarity"]
        HYBRID["Hybrid Scoring: 60% Structured / 40% Semantic"]
        CACHE[("Local Embedding Cache")]
        EMBED --> VECTOR --> COSINE
        VECTOR <--> CACHE
    end

    SEARCH --> SEMANTIC
    SEMANTIC --> LISTING
    SEMANTIC --> EMBED
    REC --> LISTING
    REC --> HYBRID
    HYBRID --> EMBED
    COSINE --> HYBRID
    COSINE --> SEMANTIC

    subgraph KNOWLEDGE["8. Knowledge and RAG Pipeline"]
        DOCS["Authorized Reference Documents"]
        LOADER["Document Loader"]
        CHUNK["Text Chunking"]
        INDEX[("Local RAG Vector Index")]
        RETRIEVE["Similarity-Based Retrieval"]
        GLOSSARY["Real Estate Glossary"]
        GENERATE["Grounded Answer Generator"]
        WORKER["Restricted OpenClaw RAG Worker"]
        LLM["OpenAI Language Model"]

        DOCS --> LOADER --> CHUNK
        CHUNK --> DOCEMBED["Document Embedding Pipeline"]
        DOCEMBED --> INDEX
        RETRIEVE --> INDEX
        RETRIEVE --> GENERATE
        GENERATE --> WORKER <--> LLM
    end

    DOCEMBED -.-> EMBED
    RAG --> GLOSSARY
    RAG --> RETRIEVE
    RETRIEVE --> EMBED

    subgraph MAIL["9. Email Automation and Human Approval"]
        DRAFT["Email Draft Generation"]
        MANAGER["Draft Manager"]
        REVIEW["Human Review and Explicit Approval"]
        VALIDATE["Recipient and Delivery Validation"]
        TRANSPORT["Email Transport"]
        SIM["Simulated Delivery - Verified"]
        SMTP["Live SMTP - Not Validated"]
        DRAFT --> MANAGER --> REVIEW
        REVIEW --> VALIDATE --> TRANSPORT
        TRANSPORT --> SIM
        TRANSPORT -.-> SMTP
    end

    EMAIL --> DRAFT
    SESSION --> DRAFT
    EMAIL --> STATS

    subgraph ALERTS["10. Saved Searches and Listing Alerts"]
        SAVED["Saved Search Manager"]
        DETECT["Listing Alert Detection and Locking"]
        TEMPLATE["Listing Alert Email Template"]
        SAVED --> DETECT --> TEMPLATE
    end

    DETECT --> LISTING
    TEMPLATE --> MANAGER
    ROUTER --> REVIEW

    subgraph SAFETY["11. Cross-Cutting Security Controls"]
        AUTH["Bearer Token and Sender Allowlist"]
        SQLSAFE["Parameterized SQL and Result Limits"]
        PRIVACY["Session Isolation and Data Minimization"]
        RAGSAFE["Restricted Tools and Unique Sessions"]
        APPROVAL["Recipient Allowlist and Draft Integrity"]
        COVERAGE["Data Coverage and Pricing Disclaimers"]
    end

    AUTH -.-> ROUTER
    SQLSAFE -.-> LISTING
    SQLSAFE -.-> STATS
    SQLSAFE -.-> COMPS
    PRIVACY -.-> SESSION
    RAGSAFE -.-> WORKER
    APPROVAL -.-> REVIEW
    APPROVAL -.-> VALIDATE
    COVERAGE -.-> STATS
    COVERAGE -.-> COMPS

    classDef interface fill:#DBEAFE,stroke:#2563EB,color:#1E3A8A
    classDef orchestration fill:#EDE9FE,stroke:#7C3AED,color:#4C1D95
    classDef agent fill:#FEF3C7,stroke:#D97706,color:#78350F
    classDef storage fill:#DCFCE7,stroke:#16A34A,color:#14532D
    classDef intelligence fill:#F3E8FF,stroke:#9333EA,color:#581C87
    classDef security fill:#FEE2E2,stroke:#DC2626,color:#7F1D1D
    classDef workflow fill:#CFFAFE,stroke:#0891B2,color:#164E63

    class WEB,WA,GW,BRIDGE,SERVER,ROUTER interface
    class INTENT,DECOMP,PLAN,EXEC,REG,AGG orchestration
    class SEARCH,MARKET,REC,RAG,EMAIL agent
    class ACTIVE,SOLD,SESSION,CACHE,INDEX storage
    class SEMANTIC,EMBED,VECTOR,COSINE,HYBRID intelligence
    class LOADER,CHUNK,RETRIEVE,GENERATE,WORKER,LLM intelligence
    class AUTH,SQLSAFE,PRIVACY,RAGSAFE,APPROVAL,COVERAGE security
    class DRAFT,MANAGER,REVIEW,VALIDATE,TRANSPORT,SIM,SMTP workflow
    class SAVED,DETECT,TEMPLATE workflow
```

## 3. Communication and Interface Layer

The application supports browser-based and WhatsApp
conversational interfaces through a shared backend.

### Browser Interface

The Express.js server provides the browser chat interface,
API endpoints, and conversational session management.

### WhatsApp Interface

The OpenClaw gateway receives messages and forwards
authorized requests through the WhatsApp bridge.

The backend validates authentication and sender identity,
maintains sender-specific conversational context, and
formats responses for WhatsApp delivery.

Both interfaces use the shared multi-agent orchestrator.

## 4. Multi-Agent Orchestration

The orchestrator coordinates five specialized agents
through a modular execution pipeline.

1. Context-aware intent classification identifies requests.
2. Query decomposition separates compound requests.
3. Task planning identifies execution dependencies.
4. The agent registry provides specialized capabilities.
5. Independent tasks can execute concurrently.
6. Dependent tasks execute after prerequisite success.
7. Response aggregation combines agent results.

Session memory preserves property filters, market context,
and relevant search results across conversational turns.

Execution safeguards handle unsupported requests,
conflicting intents, and agent failures.

Session memory is maintained in-process and is not durable
across application restarts.

## 5. Property and Market Intelligence

### Property Search and Comparison

Natural-language requests are converted into validated
property filters and parameterized MLS queries.

The search pipeline supports pagination, conversational
filter refinement, and comparison of selected properties.

### Market Statistics and Comparable Sales

Historical sales support price trends, median prices,
average prices, days on market, and sale-to-list ratios.

Comparable-sales analysis evaluates pricing using
recent transactions and similar property sizes.

Historical coverage limitations are disclosed, and
pricing estimates are withheld when recent comparable
sales are insufficient.

## 6. AI and Recommendation Pipeline

### Semantic Property Search

Property descriptions and user preferences are encoded
using the local all-MiniLM-L6-v2 transformer model.

The resulting 384-dimensional embeddings are compared
using cosine similarity to rank relevant candidates.

### Hybrid Recommendation Engine

The recommendation engine combines structured property
similarity (60%) and semantic similarity (40%).

Historical comparable sales provide additional pricing
context when sufficient recent transactions exist.

Local embedding caching reduces repeated computation.
Candidate limits and vector validation bound processing.
Semantic relevance scores are not verified property facts.

## 7. Retrieval-Augmented Generation Architecture

### Offline Document Indexing

Authorized reference documents are loaded, divided into
overlapping text chunks, and encoded as local embeddings.
The resulting vectors and source metadata form a RAG index.

### Runtime Knowledge Retrieval

User questions are embedded and matched against indexed
document chunks using cosine similarity.

Retrieved references are supplied to a restricted OpenClaw
worker for source-grounded language model generation.

Common real estate definitions use a local glossary.
The RAG worker uses unique sessions and restricted tools.

End-to-end generation was verified with synthetic documents.
Grounding instructions do not guarantee factual accuracy.

## 8. Email Automation and Listing Alerts

The email agent generates property and market reports
using conversational results and historical MLS analytics.

Managed email delivery requires recipient authorization,
draft integrity verification, and explicit human approval.

Approval expiration, duplicate prevention, and delivery
validation provide additional operational safeguards.

### Saved Searches and Listing Alerts

Saved-search criteria support matching active listings,
detecting new results, and generating alert email drafts.

Alert locking and duplicate checks reduce repeated drafts.

Simulated email delivery was validated successfully.
Live SMTP delivery and continuous alert scheduling
remain outside the verified deployment scope.

## 9. Database and Storage Architecture

| Data Resource | Architectural Responsibility |
|---|---|
| rets_property | Active listings, structured filters, semantic search, and recommendations |
| california_sold | Historical transactions, market analytics, and comparable sales |
| Local embedding cache | Reusable property representations |
| Local RAG index | Document chunks, vectors, and source metadata |
| Session memory | Conversational filters, preferences, and results |
| Workflow state | Saved searches, alert tracking, and email approval state |

The MySQL access layer uses parameterized queries and
bounded retrieval to support read-only MLS operations.

Local AI resources are separated from application code.
Confidential datasets, credentials, and generated indexes
are excluded from the public repository.

In-process state requires further persistence engineering
for reliable recovery across application restarts.

## 10. Security and Trust Boundaries

| Trust Boundary | Implemented Safeguards |
|---|---|
| WhatsApp to backend | Bearer-token authentication and sender allowlisting |
| Application to MLS | Parameterized SQL, input validation, bounded retrieval |
| Conversational context | Sender-specific sessions and context isolation |
| RAG worker | Restricted tools, unique sessions, grounding instructions |
| Email delivery | Recipient authorization, approval, draft integrity |
| Public repository | Credential and confidential data exclusions |

The backend binds to the local loopback interface.
Live email delivery is disabled by default.

Further production hardening includes encrypted database
transport, durable workflow state, stronger runtime
isolation, monitoring, and comprehensive access controls.

Implemented safeguards do not constitute formal security
certification or guarantee complete threat prevention.

## 11. End-to-End Execution Flows

| User Request | Execution Path |
|---|---|
| Find homes in Irvine | Intent classification, property filters, active MLS search |
| Under $1.2 million | Session context, filter refinement, updated search |
| Show six-month market trends | Market agent, historical sales, coverage analysis |
| Find homes with modern kitchens | Structured filtering, embeddings, semantic ranking |
| Recommend similar properties | Hybrid scoring, active listings, comparable sales |
| Compare the first two properties | Session results, comparison engine |
| Explain a real estate term | Local glossary or document-grounded RAG |
| Draft a market report email | Market statistics, email draft generation |
| Approve an authorized email draft | Approval validation, configured delivery mode |

Compound requests can invoke multiple specialized agents
through parallel or dependency-aware execution.

Results are aggregated and formatted for the originating
communication interface.

## 12. Deployment and Validation

The application runs in a WSL2 Ubuntu environment
using Node.js, Express.js, OpenClaw, and MySQL access.

The backend is managed through systemd and binds to
the local loopback interface on port 3000.

| Validation Area | Final Result |
|---|---|
| Automated regression tests | 695/695 passed |
| Live MLS retrieval | Verified |
| Conversational property search | Verified |
| Market analytics and recommendations | Verified |
| WhatsApp communication | Verified live |
| Document-grounded RAG generation | Synthetic validation |
| Managed email approval and delivery | Simulated validation |
| Actual SMTP delivery | Not validated |

The architecture represents the integrated capstone
implementation, not a certified production deployment.
