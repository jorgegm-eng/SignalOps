# ADR-003: Human-in-the-Loop Guardrails & n8n External Orchestration

- **Status:** Accepted
- **Date:** 2026-12-24

## Context
Allowing an LLM to autonomously email enterprise customers, open production GitHub issues, or page on-call engineers without oversight is unacceptable in production B2B environments. Simultaneously, hardcoding integrations for Slack, Jira, GitHub, Gmail, and PagerDuty inside the core backend creates maintenance bloat.

## Decision
1. **Risk-Tiered Human-in-the-Loop (HITL):**
   - Every proposed agent action is classified as `low`, `medium`, or `high` risk.
   - `medium` and `high` risk actions are persisted in `action_approvals` (`status = pending`) and require explicit operator approval or rejection in the Command Center, creating an immutable audit log.
2. **Decouple External Side-Effects via n8n:**
   - The core platform focuses on domain state, RAG, AI reasoning, and approvals.
   - External channel ingestion and outbound side-effects are delegated to **n8n** workflows stored as versioned JSON under `infra/n8n/workflows/`.
   - All traffic between SignalOps and n8n is authenticated with **HMAC-SHA256 signatures** (`x-signalops-signature` + `x-signalops-timestamp`) verified in constant time.

## Consequences
- **Positive:** Ops teams can customize Slack/GitHub/Email integrations visually in n8n without redeploying the core API; enterprise safety is guaranteed via HITL approvals and signed webhooks.
- **Trade-off:** Requires keeping the shared HMAC secret synchronized between `.env` and n8n credentials.
