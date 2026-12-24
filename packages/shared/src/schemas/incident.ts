import { z } from "zod";

/**
 * Domain enums & schemas shared across API, AI Worker, and Web Command Center.
 * Keeping Zod schemas as the single source of truth eliminates drift between
 * HTTP boundaries, BullMQ job payloads, LLM structured outputs, and UI types.
 */

export const IncidentChannelSchema = z.enum([
  "web_widget",
  "email",
  "slack",
  "github",
  "n8n_webhook",
]);
export type IncidentChannel = z.infer<typeof IncidentChannelSchema>;

export const IncidentSeveritySchema = z.enum(["critical", "high", "medium", "low"]);
export type IncidentSeverity = z.infer<typeof IncidentSeveritySchema>;

export const IncidentStatusSchema = z.enum([
  "queued",
  "triaging",
  "awaiting_approval",
  "auto_resolved",
  "resolved",
  "escalated",
  "failed",
]);
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;

export const IncidentCategorySchema = z.enum([
  "infrastructure",
  "authentication",
  "billing",
  "api_integration",
  "data_pipeline",
  "security",
  "general",
]);
export type IncidentCategory = z.infer<typeof IncidentCategorySchema>;

export const ActionRiskLevelSchema = z.enum(["low", "medium", "high"]);
export type ActionRiskLevel = z.infer<typeof ActionRiskLevelSchema>;

export const ApprovalStatusSchema = z.enum([
  "pending",
  "approved",
  "rejected",
  "executed",
  "failed",
]);
export type ApprovalStatus = z.infer<typeof ApprovalStatusSchema>;

export const ProposedActionTypeSchema = z.enum([
  "send_customer_reply",
  "create_github_issue",
  "notify_slack_oncall",
  "trigger_n8n_runbook",
  "escalate_pagerduty",
]);
export type ProposedActionType = z.infer<typeof ProposedActionTypeSchema>;

export const CreateIncidentInputSchema = z.object({
  tenantId: z.string().min(2).max(64).default("tenant_acme_cloud"),
  externalId: z.string().max(128).optional(),
  idempotencyKey: z.string().min(4).max(128).optional(),
  channel: IncidentChannelSchema.default("web_widget"),
  reporterName: z.string().min(1).max(120),
  reporterEmail: z.string().email(),
  title: z.string().min(4).max(200),
  description: z.string().min(10).max(5000),
  metadata: z.record(z.unknown()).optional(),
});
export type CreateIncidentInput = z.infer<typeof CreateIncidentInputSchema>;

export const RagCitationSchema = z.object({
  documentId: z.string(),
  documentTitle: z.string(),
  chunkIndex: z.number().int().nonnegative(),
  excerpt: z.string(),
  score: z.number().min(0).max(1),
  retrievalMethod: z.enum(["semantic", "lexical", "hybrid_rrf"]),
});
export type RagCitation = z.infer<typeof RagCitationSchema>;

export const ProposedActionSchema = z.object({
  type: ProposedActionTypeSchema,
  title: z.string().min(3).max(140),
  rationale: z.string().min(5).max(500),
  riskLevel: ActionRiskLevelSchema,
  requiresApproval: z.boolean(),
  payload: z.record(z.unknown()),
});
export type ProposedAction = z.infer<typeof ProposedActionSchema>;

/**
 * Strict structured output schema enforced on the AI Triage Agent.
 * Any LLM output that fails this schema is rejected by guardrails and retried.
 */
export const AgentTriageResultSchema = z.object({
  severity: IncidentSeveritySchema,
  category: IncidentCategorySchema,
  confidence: z.number().min(0).max(1),
  sentiment: z.enum(["urgent_frustrated", "neutral", "positive"]),
  rootCauseHypothesis: z.string().min(10).max(1200),
  suggestedReply: z.string().min(10).max(2000),
  reasoningSteps: z.array(z.string().min(3)).min(2).max(8),
  proposedActions: z.array(ProposedActionSchema).min(1).max(4),
});
export type AgentTriageResult = z.infer<typeof AgentTriageResultSchema>;

export const ApprovalDecisionInputSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reviewerName: z.string().min(2).max(100).default("On-Call Engineer"),
  reviewerNote: z.string().max(500).optional(),
});
export type ApprovalDecisionInput = z.infer<typeof ApprovalDecisionInputSchema>;

export const CreateKnowledgeDocInputSchema = z.object({
  tenantId: z.string().min(2).max(64).default("tenant_acme_cloud"),
  title: z.string().min(3).max(200),
  sourceType: z.enum(["runbook", "postmortem", "api_docs", "faq", "sla_policy"]).default("runbook"),
  tags: z.array(z.string().min(1).max(40)).default([]),
  content: z.string().min(30).max(50000),
});
export type CreateKnowledgeDocInput = z.infer<typeof CreateKnowledgeDocInputSchema>;
