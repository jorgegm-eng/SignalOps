# SignalOps — System Architecture

> **Design Philosophy:** Build a production-grade, event-driven B2B Operations & Support Command Center where AI agents augment operators with verifiable knowledge (Hybrid RAG), bounded autonomy (Human-in-the-Loop), full observability, and decoupled external orchestration (n8n).

---

## 1. High-Level Architecture

```mermaid
flowchart LR
    subgraph Channels["External Channels"]
        C1["Web Widget / Demo"]
        C2["Slack / Email / GitHub"]
    end

    subgraph N8N["n8n Orchestrator (Docker)"]
        W1["Inbound Triage Workflow"]
        W2["Outbound Action Dispatcher"]
    end

    subgraph Core["SignalOps Core (Monorepo)"]
        API["apps/api (Fastify + Zod + SSE)"]
        WORKER["apps/ai-worker (BullMQ + Hybrid RAG + Agent)"]
        WEB["apps/web (Next.js App Router Command Center)"]
    end

    subgraph Data["State & Messaging"]
        PG["PostgreSQL 16 + pgvector"]
        REDIS["Redis 7 (BullMQ + Pub/Sub)"]
    end

    subgraph LLM["LLM Providers"]
        GEMINI["Google Gemini / OpenAI / Demo Engine"]
    end

    C2 --> W1
    W1 -- "HMAC-SHA256 + Idempotency-Key" --> API
    C1 --> WEB
    WEB -- "REST + SSE Stream" --> API
    API --> PG
    API -- "Enqueue Job" --> REDIS
    REDIS -- "Consume Job" --> WORKER
    WORKER -- "Hybrid RAG (pgvector + FTS)" --> PG
    WORKER -- "Structured Output + Tool Calling" --> GEMINI
    WORKER -- "Publish Realtime Event" --> REDIS
    REDIS -- "SSE Push" --> API
    WORKER -- "Signed Outbound Webhook" --> W2
    W2 --> C2
```

---

## 2. Monorepo Structure (Feature-Sliced, Zero Monoliths)

Every app is split by **business capability (vertical slices)** rather than giant technical layers:

```text
SignalOps/
├── apps/
│   ├── api/                 # Core REST + SSE API (Fastify, Drizzle ORM, BullMQ producer)
│   │   └── src/
│   │       ├── config/      # Strictly validated env config (Zod)
│   │       ├── db/          # Drizzle schema, PostgreSQL pool, migrations & seed
│   │       ├── infra/       # Redis, BullMQ queues, SSE event bus
│   │       └── modules/     # Feature-sliced domain modules:
│   │           ├── incidents/   (routes, service, repository)
│   │           ├── knowledge/   (runbooks/docs ingestion & chunk indexing)
│   │           ├── approvals/   (Human-in-the-Loop approve/reject + dispatch)
│   │           ├── webhooks/    (HMAC-SHA256 verified n8n inbound endpoint)
│   │           ├── analytics/   (MTTR, AI latency, token cost, confidence)
│   │           └── evals/       (AI evaluation runs & regression metrics)
│   ├── ai-worker/           # Dedicated asynchronous AI & automation worker
│   │   └── src/
│   │       ├── rag/         # Chunker, embedding provider, Hybrid RRF retriever
│   │       ├── agent/       # Triage agent, LLM adapters, guardrails, prompt builder
│   │       ├── n8n/         # Signed outbound webhook dispatcher with backoff
│   │       └── evals/       # Golden dataset & automated accuracy/groundedness harness
│   └── web/                 # Next.js 15 App Router Command Center UI
│       └── src/
│           ├── components/  # Modular UI per feature (inbox, drawer, approvals, evals, kb)
│           └── lib/         # Typed API client & SSE hook
├── packages/
│   └── shared/              # Shared Zod contracts, HMAC crypto, queue/event types
├── infra/
│   ├── docker-compose.yml   # Postgres (pgvector) + Redis + n8n + app services
│   ├── postgres/init.sql    # Enables pgvector & pg_trgm extensions
│   └── n8n/workflows/       # Ready-to-import n8n workflow JSONs
└── docs/
    ├── architecture.md      # This document
    └── adr/                 # Architecture Decision Records (001–004)
```

---

## 3. End-to-End Request & Failure Flow

1. **Ingestion (`POST /api/v1/webhooks/n8n` or `POST /api/v1/incidents`):**
   - Validates HMAC-SHA256 signature + replay timestamp window (5 minutes) for external webhooks.
   - Enforces **idempotency** (`idempotency_key` unique per tenant) so webhook retries from n8n never create duplicate incidents or double-charge LLM tokens.
   - Persists incident in `queued` state and enqueues a BullMQ job in Redis.
   - Immediately returns `202 Accepted` so webhook callers never time out waiting for an LLM.

2. **AI Triage Pipeline (`apps/ai-worker`):**
   - Updates status to `triaging` and emits a real-time SSE event.
   - Runs **Hybrid RAG** against tenant-scoped runbooks/postmortems: combines cosine vector similarity (`pgvector`) + lexical keyword ranking (`tsvector` / token overlap) fused via **Reciprocal Rank Fusion (RRF)**.
   - Calls the configured LLM provider (`gemini`, `openai`, or deterministic `demo` fallback) with strict **Zod structured output validation**.
   - Records an immutable **LLM Trace** (model, prompt/completion tokens, estimated USD cost, latency, confidence, citations).
   - Evaluates **Risk Policy**:
     - `low` risk actions (e.g., internal tagging or safe draft) can auto-execute or complete cleanly.
     - `medium` / `high` risk actions (e.g., emailing customers, creating GitHub issues, paging on-call) enter `awaiting_approval` (**Human-in-the-Loop**).

3. **Human-in-the-Loop & n8n Execution:**
   - Operator reviews root-cause hypothesis, reasoning steps, and RAG citations in the Command Center.
   - Clicking **Approve** records the reviewer audit trail and dispatches a signed webhook to **n8n** (`02-outbound-action-dispatcher.json`) with exponential backoff retries.

---

## 4. Architecture Decision Records (ADRs)

- [ADR-001: Modular Monorepo & Event-Driven Queues](adr/001-modular-monorepo-and-event-driven-queues.md)
- [ADR-002: Hybrid RAG with PostgreSQL pgvector & RRF](adr/002-hybrid-rag-pgvector-and-rrf.md)
- [ADR-003: Human-in-the-Loop Guardrails & n8n Decoupling](adr/003-human-in-the-loop-and-n8n-decoupling.md)
- [ADR-004: LLM Observability, Cost Tracking & Automated Evals](adr/004-llm-observability-and-evals.md)
