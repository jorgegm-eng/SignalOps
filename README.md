# SignalOps — AI Operations & Incident Command Center

> **Event-driven B2B Operations Platform** combining **Hybrid RAG (`pgvector` + RRF)**, **Guarded AI Triage Agents**, **Human-in-the-Loop (HITL) Approvals**, **Real-time SSE Observability**, and **Bidirectional n8n Workflow Orchestration**.

![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-pgvector-4169E1?logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis_7-BullMQ-DC382D?logo=redis&logoColor=white)
![n8n](https://img.shields.io/badge/n8n-Workflows-EA4B71?logo=n8n&logoColor=white)

---

## Why SignalOps?

Most AI demos stop at a synchronous chat box. **SignalOps** is architected like a real production B2B SaaS platform:

- **Event-Driven & Resilient:** Inbound webhooks return `202 Accepted` in < 100ms, enforce **idempotency keys**, and offload slow LLM/RAG work to **Redis + BullMQ** workers with exponential backoff.
- **Hybrid RAG inside PostgreSQL (`pgvector` + FTS + RRF):** Combines dense vector similarity and lexical search via **Reciprocal Rank Fusion** so exact error codes (`ERR_OAUTH_STATE_MISMATCH`, `HTTP 502`) and natural-language symptoms both retrieve grounded runbook citations.
- **Bounded AI Autonomy (Human-in-the-Loop):** Strict **Zod structured outputs** + programmatic **safety guardrails** guarantee that external side-effects (customer replies, GitHub issues, PagerDuty escalations) always require operator approval before dispatching.
- **Decoupled Automation with n8n:** External channel ingestion and outbound actions run through versioned **n8n workflows** authenticated with constant-time **HMAC-SHA256** signatures and 5-minute replay protection.
- **LLM Observability & Automated Evals:** Tracks tokens, latency, USD cost, and schema validity per trace (`llm_traces`), backed by an automated **Golden Dataset Eval Gate** (`npm run evals`) in CI.

---

## Architecture Overview

```mermaid
flowchart LR
    EXT["Slack / Email / GitHub"] --> N8N_IN["n8n Inbound Workflow"]
    N8N_IN -- "HMAC-SHA256 + Idempotency" --> API["apps/api (Fastify + Drizzle + SSE)"]
    WEB["apps/web (Next.js Command Center)"] <-- "REST + Live SSE" --> API
    API --> PG[("PostgreSQL 16 + pgvector")]
    API -- "BullMQ Jobs" --> REDIS[("Redis 7 + Pub/Sub")]
    REDIS --> WORKER["apps/ai-worker (Hybrid RAG + AI Agent)"]
    WORKER -- "Vector + FTS (RRF)" --> PG
    WORKER -- "Structured JSON + Guardrails" --> LLM["Gemini / OpenAI / Demo Engine"]
    WORKER -- "Signed Outbound Webhook" --> N8N_OUT["n8n Action Dispatcher"]
    N8N_OUT --> EXT
```

Read the full deep dive and Architecture Decision Records:
- [System Architecture](docs/architecture.md)
- [ADR-001: Modular Monorepo & Event-Driven Queues](docs/adr/001-modular-monorepo-and-event-driven-queues.md)
- [ADR-002: Hybrid RAG with PostgreSQL pgvector & RRF](docs/adr/002-hybrid-rag-pgvector-and-rrf.md)
- [ADR-003: Human-in-the-Loop Guardrails & n8n Decoupling](docs/adr/003-human-in-the-loop-and-n8n-decoupling.md)
- [ADR-004: LLM Observability, Cost Tracking & Automated Evals](docs/adr/004-llm-observability-and-evals.md)

---

## Feature-Sliced Monorepo Structure

```text
SignalOps/
├── apps/
│   ├── api/            # Fastify REST + SSE API (modules: incidents, approvals, knowledge, webhooks, analytics, evals, stream)
│   ├── ai-worker/      # BullMQ Worker (rag/, agent/, n8n/, evals/)
│   └── web/            # Next.js 15 App Router Command Center UI
├── packages/
│   └── shared/         # Shared Zod schemas, HMAC-SHA256 crypto, queue/SSE contracts
├── infra/
│   ├── docker-compose.yml
│   ├── postgres/init.sql
│   └── n8n/workflows/  # Importable inbound & outbound n8n workflow JSONs
├── docs/               # Architecture & ADRs
└── .github/workflows/  # GitHub Actions CI (typecheck, tests, AI evals, build)
```

---

## Quick Start (Zero API Key Required)

SignalOps ships with `AI_PROVIDER=demo` enabled by default so you can run the **entire stack** locally without paying for LLM tokens. To use live Gemini models, set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...` in `.env`.

### 1. Environment & Infrastructure
```bash
cp .env.example .env
npm install
npm run infra:up          # Starts PostgreSQL 16 (pgvector), Redis 7, and n8n
```

### 2. Migrate & Seed Operational Runbooks
```bash
npm run db:migrate        # Creates tables + pgvector/pg_trgm extensions
npm run db:seed           # Seeds 5 realistic SRE/Support runbooks & postmortems
```

### 3. Run Services (3 terminals)
```bash
npm run dev:api           # http://localhost:4000
npm run dev:worker        # BullMQ AI Triage & n8n Action Worker
npm run dev:web           # http://localhost:3000
```

### 4. Try the Live Demo Flow
1. Open **http://localhost:3000**.
2. Click **"Simulate Live Incident"** in the sidebar.
3. Watch the live SSE banner stream `queued` → `triaging` → `awaiting_approval`.
4. Click the incident to inspect the **AI Root-Cause Hypothesis**, **Hybrid RAG Citations (RRF)**, and **Approve** a proposed action to trigger the signed **n8n** outbound dispatcher!

---

## Quality Gates, Tests & AI Evals

```bash
npm run typecheck   # Strict TypeScript check across all workspaces
npm test            # Unit tests (HMAC security, Hybrid RRF, HITL guardrails)
npm run evals       # Automated Golden Dataset AI Evaluation Gate
npm run build       # Full production build (shared, api, ai-worker, web)
```

---

## Author

**Jorge González Muñoz** — Software Engineer | Product Engineer & AI  
[GitHub](https://github.com/jorgegm-eng) · [LinkedIn](https://www.linkedin.com/in/jorge-gonzález-muñoz-841915412)
