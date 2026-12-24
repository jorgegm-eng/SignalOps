import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  real,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  customType,
} from "drizzle-orm/pg-core";
import type { RagCitation } from "@signalops/shared";

/**
 * Custom Drizzle column type for pgvector `vector(dim)`.
 * We use 256 dimensions so deterministic local embeddings (demo mode) and
 * Matryoshka-truncated production embeddings (Gemini/OpenAI) share the exact same schema.
 */
export const vector = (name: string, dimensions: number) =>
  customType<{ data: number[]; driverData: string }>({
    dataType() {
      return `vector(${dimensions})`;
    },
    toDriver(value: number[]): string {
      return `[${value.join(",")}]`;
    },
    fromDriver(value: string): number[] {
      return value
        .replace(/^\[|\]$/g, "")
        .split(",")
        .map((n) => Number(n));
    },
  })(name);

export const incidents = pgTable(
  "incidents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    externalId: varchar("external_id", { length: 128 }),
    idempotencyKey: varchar("idempotency_key", { length: 128 }),
    channel: varchar("channel", { length: 32 }).notNull().default("web_widget"),
    reporterName: varchar("reporter_name", { length: 120 }).notNull(),
    reporterEmail: varchar("reporter_email", { length: 180 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    status: varchar("status", { length: 32 }).notNull().default("queued"),
    severity: varchar("severity", { length: 16 }),
    category: varchar("category", { length: 32 }),
    sentiment: varchar("sentiment", { length: 32 }),
    confidence: real("confidence"),
    rootCauseHypothesis: text("root_cause_hypothesis"),
    suggestedReply: text("suggested_reply"),
    reasoningSteps: jsonb("reasoning_steps").$type<string[]>().default([]),
    citations: jsonb("citations").$type<RagCitation[]>().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_incidents_tenant_created").on(table.tenantId, table.createdAt),
    index("idx_incidents_status").on(table.status),
    uniqueIndex("uq_incidents_tenant_idempotency").on(table.tenantId, table.idempotencyKey),
  ]
);

export const actionApprovals = pgTable(
  "action_approvals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    incidentId: uuid("incident_id")
      .notNull()
      .references(() => incidents.id, { onDelete: "cascade" }),
    actionType: varchar("action_type", { length: 64 }).notNull(),
    title: varchar("title", { length: 140 }).notNull(),
    rationale: text("rationale").notNull(),
    riskLevel: varchar("risk_level", { length: 16 }).notNull(),
    requiresApproval: boolean("requires_approval").notNull().default(true),
    status: varchar("status", { length: 24 }).notNull().default("pending"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    reviewerName: varchar("reviewer_name", { length: 100 }),
    reviewerNote: text("reviewer_note"),
    n8nExecutionStatus: varchar("n8n_execution_status", { length: 32 }),
    n8nResponse: jsonb("n8n_response").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    executedAt: timestamp("executed_at", { withTimezone: true }),
  },
  (table) => [
    index("idx_approvals_incident").on(table.incidentId),
    index("idx_approvals_tenant_status").on(table.tenantId, table.status),
  ]
);

export const knowledgeDocuments = pgTable(
  "knowledge_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    sourceType: varchar("source_type", { length: 32 }).notNull().default("runbook"),
    tags: jsonb("tags").$type<string[]>().default([]),
    content: text("content").notNull(),
    chunkCount: integer("chunk_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_knowledge_docs_tenant").on(table.tenantId)]
);

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => knowledgeDocuments.id, { onDelete: "cascade" }),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", 256).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_knowledge_chunks_tenant_doc").on(table.tenantId, table.documentId)]
);

export const llmTraces = pgTable(
  "llm_traces",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: varchar("tenant_id", { length: 64 }).notNull(),
    incidentId: uuid("incident_id").references(() => incidents.id, { onDelete: "set null" }),
    provider: varchar("provider", { length: 32 }).notNull(),
    model: varchar("model", { length: 64 }).notNull(),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    estimatedCostUsd: real("estimated_cost_usd").notNull().default(0),
    latencyMs: integer("latency_ms").notNull().default(0),
    schemaValid: boolean("schema_valid").notNull().default(true),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("idx_llm_traces_tenant_created").on(table.tenantId, table.createdAt)]
);

export const evalRuns = pgTable("eval_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  provider: varchar("provider", { length: 32 }).notNull(),
  model: varchar("model", { length: 64 }).notNull(),
  totalCases: integer("total_cases").notNull(),
  passedCases: integer("passed_cases").notNull(),
  severityAccuracy: real("severity_accuracy").notNull(),
  categoryAccuracy: real("category_accuracy").notNull(),
  citationRecall: real("citation_recall").notNull(),
  safetyPassRate: real("safety_pass_rate").notNull(),
  avgLatencyMs: integer("avg_latency_ms").notNull(),
  details: jsonb("details").$type<Record<string, unknown>[]>().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
