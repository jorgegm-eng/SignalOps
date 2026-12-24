import type {
  AnalyticsOverview,
  ApprovalRecord,
  IncidentDetail,
  IncidentRecord,
  KnowledgeDocRecord,
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export const signalOpsApi = {
  listIncidents: (status?: string) =>
    requestJson<{ items: IncidentRecord[] }>(
      `/api/v1/incidents${status && status !== "all" ? `?status=${status}` : ""}`
    ),

  getIncidentDetail: (id: string) =>
    requestJson<IncidentDetail>(`/api/v1/incidents/${id}`),

  createIncident: (input: {
    channel: string;
    reporterName: string;
    reporterEmail: string;
    title: string;
    description: string;
  }) =>
    requestJson<{ incident: IncidentRecord; deduplicated: boolean }>(`/api/v1/incidents`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  simulateIncident: (scenarioIndex?: number) =>
    requestJson<{ incident: IncidentRecord }>(`/api/v1/incidents/simulate`, {
      method: "POST",
      body: JSON.stringify(
        typeof scenarioIndex === "number" ? { scenarioIndex } : {}
      ),
    }),

  listApprovals: (status?: string) =>
    requestJson<{ items: ApprovalRecord[] }>(
      `/api/v1/approvals${status && status !== "all" ? `?status=${status}` : ""}`
    ),

  decideApproval: (
    id: string,
    decision: "approved" | "rejected",
    reviewerName = "On-Call Engineer"
  ) =>
    requestJson<{ approval: ApprovalRecord }>(`/api/v1/approvals/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, reviewerName }),
    }),

  listKnowledge: () =>
    requestJson<{ items: KnowledgeDocRecord[] }>(`/api/v1/knowledge`),

  createKnowledgeDoc: (input: {
    title: string;
    sourceType: string;
    tags: string[];
    content: string;
  }) =>
    requestJson<{ document: KnowledgeDocRecord }>(`/api/v1/knowledge`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getAnalyticsOverview: () =>
    requestJson<AnalyticsOverview>(`/api/v1/analytics/overview`),
};
