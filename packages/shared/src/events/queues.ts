/**
 * Queue names, job payload contracts, and Server-Sent Event (SSE) topics.
 */

export const QUEUE_NAMES = {
  INCIDENT_TRIAGE: "signalops:incident-triage",
  ACTION_DISPATCH: "signalops:action-dispatch",
  KNOWLEDGE_INDEX: "signalops:knowledge-index",
} as const;

export const PUBSUB_CHANNELS = {
  REALTIME_EVENTS: "signalops:realtime-events",
} as const;

export interface IncidentTriageJobData {
  incidentId: string;
  tenantId: string;
  attemptOrigin: "webhook" | "api" | "simulation";
}

export interface ActionDispatchJobData {
  approvalId: string;
  incidentId: string;
  tenantId: string;
}

export interface RealtimeEvent {
  type:
    | "incident.created"
    | "incident.triaging"
    | "incident.triaged"
    | "incident.failed"
    | "approval.updated"
    | "action.executed"
    | "knowledge.indexed";
  tenantId: string;
  incidentId?: string;
  timestamp: string;
  summary: string;
  data?: Record<string, unknown>;
}
