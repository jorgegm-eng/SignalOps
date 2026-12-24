-- Enable pgvector for dense semantic embeddings & pg_trgm for lexical matching
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
