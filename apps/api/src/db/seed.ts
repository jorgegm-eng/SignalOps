import { db, pool } from "./client.js";
import { knowledgeDocuments, knowledgeChunks } from "./schema.js";
import { env } from "../config/env.js";
import { eq } from "drizzle-orm";

/**
 * Deterministic 256-dim local text embedding used for instant seeding & demo mode.
 * Produces stable normalized vectors matching the AI Worker's local embedding space.
 */
function embedTextDeterministic(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ_-]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vec[idx] = (vec[idx] ?? 0) + sign;
  }

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

const SEED_RUNBOOKS = [
  {
    title: "Runbook: OAuth2 & SSO Token Refresh Failures (ERR_OAUTH_STATE_MISMATCH)",
    sourceType: "runbook",
    tags: ["auth", "sso", "oauth", "cookies"],
    content:
      "When enterprise users report ERR_OAUTH_STATE_MISMATCH or infinite redirect loops during SSO login, verify SameSite=None and Secure flags on session cookies behind reverse proxies. Check Redis session TTL (must be >= 900s) and verify clock skew between IdP and API gateways (< 30s). Remediation: flush stale OAuth state keys in Redis, confirm proxy X-Forwarded-Proto=https header, and notify customer admins before forcing re-authentication.",
  },
  {
    title: "Runbook: PostgreSQL Connection Pool Exhaustion & HTTP 502/504 Timeouts",
    sourceType: "runbook",
    tags: ["postgres", "infrastructure", "502", "timeouts"],
    content:
      "HTTP 502 Bad Gateway or 504 Gateway Timeout spikes correlated with 'remaining connection slots are reserved' indicate PostgreSQL pool exhaustion. Check PgBouncer transaction pool saturation, identify long-running analytical queries via pg_stat_activity (> 10s), and terminate blocking locks if SLA is breached. Escalate to Infrastructure On-Call via Slack and open a P1 GitHub incident issue.",
  },
  {
    title: "Postmortem #412: Stripe Webhook Duplicate Charges & Idempotency Enforcement",
    sourceType: "postmortem",
    tags: ["billing", "stripe", "webhooks", "idempotency"],
    content:
      "Duplicate billing events occurred when Stripe retried invoice.payment_succeeded webhooks after a 3-second latency spike. Root cause was missing unique constraint on (tenant_id, idempotency_key). Resolution: verify Stripe-Signature HMAC header, enforce idempotent upsert on payment ledger, and issue automated refund draft requiring Finance Human-in-the-Loop approval before execution.",
  },
  {
    title: "API Integration Guide: Rate Limiting (HTTP 429) & Webhook Backoff Policy",
    sourceType: "api_docs",
    tags: ["api", "rate-limit", "429", "webhooks", "n8n"],
    content:
      "Public API endpoints enforce sliding-window rate limits in Redis (120 req/min per tenant API key). Clients receiving HTTP 429 Too Many Requests should inspect Retry-After header and apply exponential backoff with jitter. For enterprise customers running high-volume n8n syncs, verify burst quota tier and recommend batch webhook endpoints.",
  },
  {
    title: "SLA & Escalation Policy — Enterprise Support Tiers",
    sourceType: "sla_policy",
    tags: ["sla", "escalation", "security", "pagerduty"],
    content:
      "Critical (P1) incidents affecting production availability, data integrity, or security must be acknowledged within 15 minutes and escalated to On-Call Slack + PagerDuty. High (P2) incidents require response within 1 hour. Any external customer email, refund, or production GitHub issue creation initiated by AI requires Human-in-the-Loop approval.",
  },
];

async function seed() {
  const tenantId = env.DEFAULT_TENANT_ID;
  const existing = await db
    .select()
    .from(knowledgeDocuments)
    .where(eq(knowledgeDocuments.tenantId, tenantId));

  if (existing.length > 0) {
    console.log(`[db:seed] Tenant ${tenantId} already has ${existing.length} runbooks. Skipping.`);
    await pool.end();
    return;
  }

  console.log(`[db:seed] Seeding ${SEED_RUNBOOKS.length} operational runbooks for ${tenantId}...`);
  for (const doc of SEED_RUNBOOKS) {
    const [inserted] = await db
      .insert(knowledgeDocuments)
      .values({
        tenantId,
        title: doc.title,
        sourceType: doc.sourceType,
        tags: doc.tags,
        content: doc.content,
        chunkCount: 1,
      })
      .returning();

    if (inserted) {
      await db.insert(knowledgeChunks).values({
        tenantId,
        documentId: inserted.id,
        chunkIndex: 0,
        content: `${doc.title}\n${doc.content}`,
        embedding: embedTextDeterministic(`${doc.title} ${doc.tags.join(" ")} ${doc.content}`),
      });
    }
  }

  console.log("[db:seed] Seed completed.");
  await pool.end();
}

seed().catch((err) => {
  console.error("[db:seed] Failed:", err);
  process.exit(1);
});
