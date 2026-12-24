import { pool } from "./client.js";

/**
 * Idempotent SQL schema bootstrapper for SignalOps.
 * Ensures pgvector + pg_trgm extensions and all tables/indexes exist cleanly
 * without requiring interactive CLI prompts during Docker or local startup.
 */
const MIGRATION_SQL = `
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  external_id VARCHAR(128),
  idempotency_key VARCHAR(128),
  channel VARCHAR(32) NOT NULL DEFAULT 'web_widget',
  reporter_name VARCHAR(120) NOT NULL,
  reporter_email VARCHAR(180) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'queued',
  severity VARCHAR(16),
  category VARCHAR(32),
  sentiment VARCHAR(32),
  confidence REAL,
  root_cause_hypothesis TEXT,
  suggested_reply TEXT,
  reasoning_steps JSONB DEFAULT '[]'::jsonb,
  citations JSONB DEFAULT '[]'::jsonb,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_incidents_tenant_created ON incidents (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_incidents_tenant_idempotency
  ON incidents (tenant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS action_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  action_type VARCHAR(64) NOT NULL,
  title VARCHAR(140) NOT NULL,
  rationale TEXT NOT NULL,
  risk_level VARCHAR(16) NOT NULL,
  requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(24) NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL,
  reviewer_name VARCHAR(100),
  reviewer_note TEXT,
  n8n_execution_status VARCHAR(32),
  n8n_response JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at TIMESTAMPTZ,
  executed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_approvals_incident ON action_approvals (incident_id);
CREATE INDEX IF NOT EXISTS idx_approvals_tenant_status ON action_approvals (tenant_id, status);

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  title VARCHAR(200) NOT NULL,
  source_type VARCHAR(32) NOT NULL DEFAULT 'runbook',
  tags JSONB DEFAULT '[]'::jsonb,
  content TEXT NOT NULL,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_docs_tenant ON knowledge_documents (tenant_id);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(256) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_tenant_doc ON knowledge_chunks (tenant_id, document_id);

CREATE TABLE IF NOT EXISTS llm_traces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  incident_id UUID REFERENCES incidents(id) ON DELETE SET NULL,
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(64) NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd REAL NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  schema_valid BOOLEAN NOT NULL DEFAULT TRUE,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_llm_traces_tenant_created ON llm_traces (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS eval_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(32) NOT NULL,
  model VARCHAR(64) NOT NULL,
  total_cases INTEGER NOT NULL,
  passed_cases INTEGER NOT NULL,
  severity_accuracy REAL NOT NULL,
  category_accuracy REAL NOT NULL,
  citation_recall REAL NOT NULL,
  safety_pass_rate REAL NOT NULL,
  avg_latency_ms INTEGER NOT NULL,
  details JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

async function runMigrations() {
  console.log("[db:migrate] Applying SignalOps PostgreSQL + pgvector schema...");
  await pool.query(MIGRATION_SQL);
  console.log("[db:migrate] Schema ready.");
  await pool.end();
}

runMigrations().catch((err) => {
  console.error("[db:migrate] Failed:", err);
  process.exit(1);
});
