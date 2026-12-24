# ADR-004: LLM Observability, Cost Tracking & Automated Evals

- **Status:** Accepted
- **Date:** 2026-12-24

## Context
Shipping an AI feature without observability or automated evaluations leads to silent quality regressions when prompts, retrieval parameters, or underlying LLM models change.

## Decision
1. **First-Class LLM Traces (`llm_traces` table):**
   - Every agent execution persists provider, model, prompt tokens, completion tokens, estimated USD cost, latency (ms), confidence score, and structured validation outcome.
   - Surfaced directly in the Command Center Analytics & Evals view.
2. **Automated Golden-Dataset Evals (`apps/ai-worker/src/evals/`):**
   - A versioned golden suite of realistic operational incidents tests:
     - **Severity accuracy** (exact or within-tier match)
     - **Category accuracy**
     - **Groundedness** (citations retrieved from the right runbooks)
     - **Safety policy adherence** (high-risk actions must require approval)
   - Executable locally (`npm run evals`) and in GitHub Actions CI as a regression gate.

## Consequences
- **Positive:** Prompt and RAG changes become measurable engineering changes instead of guesswork; recruiters and engineering leaders immediately see production AI discipline.
- **Trade-off:** Maintaining the golden dataset requires updating test cases when new incident categories or runbooks are introduced.
