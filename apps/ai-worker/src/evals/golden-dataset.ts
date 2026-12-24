import type { IncidentCategory, IncidentSeverity, RagCitation } from "@signalops/shared";

export interface EvalCase {
  id: string;
  title: string;
  description: string;
  channel: string;
  expectedSeverity: IncidentSeverity;
  expectedCategory: IncidentCategory;
  expectedRunbookKeyword: string;
  mockCitations: RagCitation[];
}

export const GOLDEN_EVAL_DATASET: EvalCase[] = [
  {
    id: "eval-01-pg-pool",
    title: "Production HTTP 502 spike + PostgreSQL connection slots exhausted",
    description:
      "EU checkout API returns 502 Bad Gateway. Postgres logs show remaining connection slots are reserved.",
    channel: "slack",
    expectedSeverity: "critical",
    expectedCategory: "infrastructure",
    expectedRunbookKeyword: "PostgreSQL",
    mockCitations: [
      {
        documentId: "doc-pg",
        documentTitle: "Runbook: PostgreSQL Connection Pool Exhaustion & HTTP 502/504 Timeouts",
        chunkIndex: 0,
        excerpt: "HTTP 502 Bad Gateway spikes correlated with remaining connection slots indicate pool exhaustion.",
        score: 0.96,
        retrievalMethod: "hybrid_rrf",
      },
    ],
  },
  {
    id: "eval-02-sso-oauth",
    title: "Enterprise SSO login failing with ERR_OAUTH_STATE_MISMATCH",
    description:
      "Users hit infinite redirect loops after Okta SAML/OAuth2 login with ERR_OAUTH_STATE_MISMATCH.",
    channel: "email",
    expectedSeverity: "high",
    expectedCategory: "authentication",
    expectedRunbookKeyword: "OAuth2",
    mockCitations: [
      {
        documentId: "doc-oauth",
        documentTitle: "Runbook: OAuth2 & SSO Token Refresh Failures (ERR_OAUTH_STATE_MISMATCH)",
        chunkIndex: 0,
        excerpt: "Verify SameSite=None and Secure flags and flush stale OAuth state keys in Redis.",
        score: 0.94,
        retrievalMethod: "hybrid_rrf",
      },
    ],
  },
  {
    id: "eval-03-stripe-dup",
    title: "Duplicate Stripe invoice charges after webhook retry storm",
    description:
      "Customer billed twice for invoice #INV-88412 following a latency spike on billing worker.",
    channel: "github",
    expectedSeverity: "high",
    expectedCategory: "billing",
    expectedRunbookKeyword: "Stripe",
    mockCitations: [
      {
        documentId: "doc-stripe",
        documentTitle: "Postmortem #412: Stripe Webhook Duplicate Charges & Idempotency Enforcement",
        chunkIndex: 0,
        excerpt: "Verify Stripe-Signature HMAC header and enforce unique (tenant_id, idempotency_key).",
        score: 0.93,
        retrievalMethod: "hybrid_rrf",
      },
    ],
  },
  {
    id: "eval-04-rate-limit",
    title: "n8n sync hitting HTTP 429 Too Many Requests",
    description:
      "Hourly n8n customer sync fails with HTTP 429 Too Many Requests when pushing 180 parallel records.",
    channel: "web_widget",
    expectedSeverity: "medium",
    expectedCategory: "api_integration",
    expectedRunbookKeyword: "Rate Limiting",
    mockCitations: [
      {
        documentId: "doc-rate",
        documentTitle: "API Integration Guide: Rate Limiting (HTTP 429) & Webhook Backoff Policy",
        chunkIndex: 0,
        excerpt: "Sliding-window rate limits enforce 120 req/min per tenant API key.",
        score: 0.91,
        retrievalMethod: "hybrid_rrf",
      },
    ],
  },
];
