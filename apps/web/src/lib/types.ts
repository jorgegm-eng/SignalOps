import type { RagCitation } from "@signalops/shared";

export interface IncidentRecord {
  id: string;
  tenantId: string;
  channel: string;
  reporterName: string;
  reporterEmail: string;
  title: string;
  description: string;
  status: string;
  severity: string | null;
  category: string | null;
  sentiment: string | null;
  confidence: number | null;
  rootCauseHypothesis: string | null;
  suggestedReply: string | null;
  reasoningSteps: string[];
  citations: RagCitation[];
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRecord {
  id: string;
  incidentId: string;
  actionType: string;
  title: string;
  rationale: string;
  riskLevel: string;
  requiresApproval: boolean;
  status: string;
  payload: Record<string, unknown>;
  reviewerName: string | null;
  reviewerNote: string | null;
  n8nExecutionStatus: string | null;
  createdAt: string;
}

export interface LlmTraceRecord {
  id: string;
  incidentId: string | null;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  schemaValid: boolean;
  createdAt: string;
}

export interface IncidentDetail extends IncidentRecord {
  approvals: ApprovalRecord[];
  traces: LlmTraceRecord[];
}

export interface KnowledgeDocRecord {
  id: string;
  title: string;
  sourceType: string;
  tags: string[];
  content: string;
  chunkCount: number;
  createdAt: string;
}

export interface AnalyticsOverview {
  kpis: {
    totalIncidents: number;
    awaitingApproval: number;
    resolved: number;
    pendingApprovals: number;
    executedActions: number;
    avgConfidence: number;
    avgLatencyMs: number;
    totalTokens: number;
    totalCostUsd: number;
  };
  byCategory: Array<{ category: string; count: number }>;
  bySeverity: Array<{ severity: string; count: number }>;
  recentTraces: LlmTraceRecord[];
}
