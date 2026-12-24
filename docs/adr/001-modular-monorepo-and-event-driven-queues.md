# ADR-001: Modular Monorepo & Event-Driven Job Queues

- **Status:** Accepted
- **Date:** 2026-12-24

## Context
AI-powered operations platforms have two fundamentally different workload profiles:
1. **Low-latency HTTP / SSE traffic** (loading dashboards, approving actions, receiving webhooks under 200ms).
2. **High-latency, failure-prone AI & integration workloads** (embedding generation, LLM calls taking 2–15s, external n8n webhook delivery).

Running LLM calls synchronously inside HTTP request handlers causes gateway timeouts, blocks webhook retries, and couples UI responsiveness to third-party LLM availability.

## Decision
1. **NPM Workspaces Monorepo** with strict package boundaries:
   - `packages/shared`: Single source of truth for Zod contracts, HMAC security, and event types.
   - `apps/api`: Fastify REST + SSE API, structured by feature modules (`incidents`, `knowledge`, `approvals`, `webhooks`, `analytics`, `evals`).
   - `apps/ai-worker`: Independent asynchronous worker consuming BullMQ jobs from Redis.
   - `apps/web`: Next.js App Router Command Center UI.
2. **Event-Driven Queueing (Redis + BullMQ):**
   - Incoming incidents are persisted first, then enqueued with exponential backoff retries (`attempts: 3`).
   - Idempotency keys prevent duplicate incident processing on retries.
   - Worker progress is broadcast back to connected UI clients via Redis Pub/Sub -> Fastify SSE.

## Consequences
- **Positive:** Sub-100ms webhook ingestion, horizontal scalability of AI workers independent of the API, zero duplicate processing on retries, clean mental model for engineers.
- **Trade-off:** Requires Redis alongside PostgreSQL, mitigated cleanly by `infra/docker-compose.yml`.
