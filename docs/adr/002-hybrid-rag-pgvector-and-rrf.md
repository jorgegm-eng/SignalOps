# ADR-002: Hybrid RAG with PostgreSQL pgvector & Reciprocal Rank Fusion (RRF)

- **Status:** Accepted
- **Date:** 2026-12-24

## Context
Technical operations incidents frequently contain exact identifiers (HTTP `502`, error codes like `ERR_OAUTH_STATE_MISMATCH`, service names like `pg-primary-eu-1`) alongside natural-language symptoms (*"users can't log in after password reset"*).

Pure dense vector search struggles with exact error codes and rare identifiers, while pure keyword search misses semantic paraphrases. Additionally, introducing a separate vector database (Pinecone/Weaviate) adds synchronization bugs and multi-tenant data leakage risks.

## Decision
1. **Keep vectors inside PostgreSQL using `pgvector`:**
   - Relational metadata (`tenant_id`, `source_type`, `tags`) and embeddings live in the same transactional ACID store.
   - Multi-tenant isolation is enforced directly in SQL `WHERE tenant_id = $1`.
2. **Hybrid Retrieval + Reciprocal Rank Fusion (RRF):**
   - Execute both dense cosine similarity search and lexical keyword scoring.
   - Fuse both ranked lists via RRF: `score(d) = Σ 1 / (k + rank_i(d))` with `k = 60`.
   - Attach explicit `RagCitation` records (document title, chunk index, score, excerpt) to every incident so operators can verify why the AI proposed a root cause.

## Consequences
- **Positive:** Single database to operate and back up, strong tenant isolation, high recall on both error codes and conceptual symptoms, transparent citations.
- **Trade-off:** For 50M+ vectors, a dedicated vector engine or partitioned HNSW index tuning would eventually be needed; for B2B SaaS knowledge bases (thousands to hundreds of thousands of chunks), `pgvector` is ideal.
