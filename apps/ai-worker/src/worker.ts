import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { Pool } from "pg";
import {
  PUBSUB_CHANNELS,
  QUEUE_NAMES,
  type ActionDispatchJobData,
  type IncidentTriageJobData,
  type RealtimeEvent,
} from "@signalops/shared";
import { workerEnv } from "./config/env.js";
import { retrieveHybridContext } from "./rag/hybrid-retriever.js";
import { runAgentTriage } from "./agent/llm-provider.js";
import { dispatchApprovedActionToN8n } from "./n8n/dispatcher.js";

const pool = new Pool({ connectionString: workerEnv.DATABASE_URL, max: 10 });
const redisConnection = new Redis(workerEnv.REDIS_URL, { maxRetriesPerRequest: null });
const redisPub = new Redis(workerEnv.REDIS_URL);

async function publishRealtime(event: RealtimeEvent) {
  await redisPub.publish(PUBSUB_CHANNELS.REALTIME_EVENTS, JSON.stringify(event));
}

async function processIncidentTriage(data: IncidentTriageJobData) {
  const { incidentId, tenantId } = data;

  const incRes = await pool.query<{
    id: string;
    title: string;
    description: string;
    channel: string;
    reporter_name: string;
    reporter_email: string;
  }>(
    `SELECT id, title, description, channel, reporter_name, reporter_email
     FROM incidents WHERE id = $1 LIMIT 1`,
    [incidentId]
  );

  const incident = incRes.rows[0];
  if (!incident) return;

  await pool.query(
    `UPDATE incidents SET status = 'triaging', updated_at = NOW() WHERE id = $1`,
    [incidentId]
  );

  await publishRealtime({
    type: "incident.triaging",
    tenantId,
    incidentId,
    timestamp: new Date().toISOString(),
    summary: `AI Agent triaging incident: ${incident.title}`,
  });

  // 1. Hybrid RAG (pgvector cosine + PostgreSQL FTS fused via RRF)
  const citations = await retrieveHybridContext({
    pool,
    tenantId,
    query: `${incident.title} ${incident.description}`,
    topK: 3,
  });

  // 2. Structured LLM Agent + Safety Guardrails
  const result = await runAgentTriage({
    incidentId,
    title: incident.title,
    description: incident.description,
    channel: incident.channel,
    reporterName: incident.reporter_name,
    reporterEmail: incident.reporter_email,
    citations,
  });

  const needsApproval = result.triage.proposedActions.some((a) => a.requiresApproval);
  const nextStatus = needsApproval ? "awaiting_approval" : "auto_resolved";

  // 3. Persist triage result, citations, LLM trace, and Human-in-the-Loop approvals
  await pool.query(
    `UPDATE incidents
     SET status = $1,
         severity = $2,
         category = $3,
         sentiment = $4,
         confidence = $5,
         root_cause_hypothesis = $6,
         suggested_reply = $7,
         reasoning_steps = $8::jsonb,
         citations = $9::jsonb,
         updated_at = NOW()
     WHERE id = $10`,
    [
      nextStatus,
      result.triage.severity,
      result.triage.category,
      result.triage.sentiment,
      result.triage.confidence,
      result.triage.rootCauseHypothesis,
      result.triage.suggestedReply,
      JSON.stringify(result.triage.reasoningSteps),
      JSON.stringify(citations),
      incidentId,
    ]
  );

  await pool.query(
    `INSERT INTO llm_traces
      (tenant_id, incident_id, provider, model, prompt_tokens, completion_tokens, estimated_cost_usd, latency_ms, schema_valid)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
    [
      tenantId,
      incidentId,
      result.provider,
      result.model,
      result.promptTokens,
      result.completionTokens,
      result.estimatedCostUsd,
      result.latencyMs,
    ]
  );

  for (const action of result.triage.proposedActions) {
    await pool.query(
      `INSERT INTO action_approvals
        (tenant_id, incident_id, action_type, title, rationale, risk_level, requires_approval, status, payload)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        tenantId,
        incidentId,
        action.type,
        action.title,
        action.rationale,
        action.riskLevel,
        action.requiresApproval,
        action.requiresApproval ? "pending" : "executed",
        JSON.stringify(action.payload),
      ]
    );
  }

  await publishRealtime({
    type: "incident.triaged",
    tenantId,
    incidentId,
    timestamp: new Date().toISOString(),
    summary: `Triaged [${result.triage.severity.toUpperCase()}] ${incident.title} (${result.triage.proposedActions.length} actions proposed)`,
    data: { severity: result.triage.severity, status: nextStatus },
  });
}

async function processActionDispatch(data: ActionDispatchJobData) {
  const res = await pool.query<{
    id: string;
    incident_id: string;
    tenant_id: string;
    action_type: string;
    title: string;
    payload: Record<string, unknown>;
    reviewer_name: string | null;
  }>(
    `SELECT id, incident_id, tenant_id, action_type, title, payload, reviewer_name
     FROM action_approvals WHERE id = $1 LIMIT 1`,
    [data.approvalId]
  );

  const approval = res.rows[0];
  if (!approval) return;

  const outcome = await dispatchApprovedActionToN8n({
    approvalId: approval.id,
    incidentId: approval.incident_id,
    actionType: approval.action_type,
    title: approval.title,
    payload: approval.payload,
    approvedBy: approval.reviewer_name ?? "Operator",
  });

  await pool.query(
    `UPDATE action_approvals
     SET status = 'executed',
         n8n_execution_status = $1,
         n8n_response = $2::jsonb,
         executed_at = NOW()
     WHERE id = $3`,
    [outcome.status, JSON.stringify(outcome.response), approval.id]
  );

  // If no pending approvals remain on this incident, mark it resolved
  const pendingRes = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM action_approvals WHERE incident_id = $1 AND status = 'pending'`,
    [approval.incident_id]
  );
  if (Number(pendingRes.rows[0]?.cnt ?? 0) === 0) {
    await pool.query(
      `UPDATE incidents SET status = 'resolved', resolved_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [approval.incident_id]
    );
  }

  await publishRealtime({
    type: "action.executed",
    tenantId: approval.tenant_id,
    incidentId: approval.incident_id,
    timestamp: new Date().toISOString(),
    summary: `Executed "${approval.title}" via n8n (${outcome.status})`,
    data: { approvalId: approval.id, n8nStatus: outcome.status },
  });
}

const triageWorker = new Worker<IncidentTriageJobData>(
  QUEUE_NAMES.INCIDENT_TRIAGE,
  async (job) => processIncidentTriage(job.data),
  { connection: redisConnection as never, concurrency: 4 }
);

const dispatchWorker = new Worker<ActionDispatchJobData>(
  QUEUE_NAMES.ACTION_DISPATCH,
  async (job) => processActionDispatch(job.data),
  { connection: redisConnection as never, concurrency: 4 }
);

triageWorker.on("failed", (job, err) => {
  console.error(`[ai-worker] triage job ${job?.id} failed:`, err.message);
});

dispatchWorker.on("failed", (job, err) => {
  console.error(`[ai-worker] dispatch job ${job?.id} failed:`, err.message);
});

console.log(
  `[ai-worker] SignalOps AI Worker started (provider=${workerEnv.AI_PROVIDER}). Listening for BullMQ jobs...`
);

const shutdown = async () => {
  await Promise.allSettled([
    triageWorker.close(),
    dispatchWorker.close(),
    redisPub.quit(),
    redisConnection.quit(),
    pool.end(),
  ]);
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
