"use client";

import { useCallback, useEffect, useState } from "react";
import { Sidebar, type NavTab } from "@/components/layout/Sidebar";
import { IncidentList } from "@/components/incidents/IncidentList";
import { IncidentDetailPanel } from "@/components/incidents/IncidentDetailPanel";
import { CreateIncidentModal } from "@/components/incidents/CreateIncidentModal";
import { ApprovalsQueueView } from "@/components/approvals/ApprovalsQueueView";
import { KnowledgeBaseView } from "@/components/knowledge/KnowledgeBaseView";
import { ObservabilityView } from "@/components/analytics/ObservabilityView";
import { WorkflowsView } from "@/components/n8n/WorkflowsView";
import { useSignalOpsStream } from "@/hooks/use-signalops-stream";
import { signalOpsApi } from "@/lib/api-client";
import type {
  AnalyticsOverview,
  ApprovalRecord,
  IncidentDetail,
  IncidentRecord,
  KnowledgeDocRecord,
} from "@/lib/types";

export default function CommandCenterPage() {
  const [activeTab, setActiveTab] = useState<NavTab>("incidents");
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<IncidentDetail | null>(null);
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [knowledge, setKnowledge] = useState<KnowledgeDocRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const refreshAll = useCallback(async () => {
    try {
      const [incRes, appRes, kbRes, anRes] = await Promise.all([
        signalOpsApi.listIncidents(),
        signalOpsApi.listApprovals(),
        signalOpsApi.listKnowledge(),
        signalOpsApi.getAnalyticsOverview(),
      ]);
      setIncidents(incRes.items);
      setApprovals(appRes.items);
      setKnowledge(kbRes.items);
      setAnalytics(anRes);
    } catch {
      // API may be offline during static preview
    }
  }, []);

  const refreshDetail = useCallback(async (id: string | null) => {
    if (!id) return;
    try {
      const d = await signalOpsApi.getIncidentDetail(id);
      setDetail(d);
    } catch {
      // Ignore transient fetch errors
    }
  }, []);

  const handleStreamEvent = useCallback(() => {
    void refreshAll();
    void refreshDetail(selectedId);
  }, [refreshAll, refreshDetail, selectedId]);

  const { connected, events } = useSignalOpsStream(handleStreamEvent);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    void refreshDetail(selectedId);
  }, [selectedId, refreshDetail]);

  const handleCreateIncident = async (input: {
    channel: string;
    reporterName: string;
    reporterEmail: string;
    title: string;
    description: string;
  }) => {
    const res = await signalOpsApi.createIncident(input);
    setActiveTab("incidents");
    setSelectedId(res.incident.id);
    await refreshAll();
  };

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      const res = await signalOpsApi.simulateIncident();
      setActiveTab("incidents");
      setSelectedId(res.incident.id);
      await refreshAll();
    } finally {
      setSimulating(false);
    }
  };

  const handleDecideApproval = async (
    approvalId: string,
    decision: "approved" | "rejected"
  ) => {
    await signalOpsApi.decideApproval(approvalId, decision);
    await refreshAll();
    await refreshDetail(selectedId);
  };

  const handleCreateKnowledge = async (input: {
    title: string;
    sourceType: string;
    tags: string[];
    content: string;
  }) => {
    await signalOpsApi.createKnowledgeDoc(input);
    await refreshAll();
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === "pending").length;

  return (
    <div className="flex min-h-screen bg-[#090b10] text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sseConnected={connected}
        pendingApprovalsCount={pendingApprovalsCount}
        simulating={simulating}
        onSimulate={handleSimulate}
      />

      <main className="flex-1 overflow-y-auto p-6">
        {events.length > 0 && (
          <div className="mb-4 flex items-center justify-between rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-2 text-xs text-indigo-200">
            <span className="truncate">
              <strong className="font-semibold">Evento en vivo:</strong> {events[0]?.summary}
            </span>
            <span className="ml-3 shrink-0 font-mono text-[10px] text-indigo-300">
              {events[0] ? new Date(events[0].timestamp).toLocaleTimeString("es-ES") : ""}
            </span>
          </div>
        )}

        {activeTab === "incidents" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-semibold text-white">Bandeja de Incidencias</h1>
                  <span className="text-xs text-slate-400">({incidents.length})</span>
                </div>
                <button
                  onClick={() => setCreateModalOpen(true)}
                  className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300 transition hover:bg-indigo-500/25"
                >
                  + Nueva Incidencia
                </button>
              </div>
              <IncidentList
                incidents={incidents}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </div>
            <div className="lg:col-span-7">
              <IncidentDetailPanel
                detail={detail}
                onDecideApproval={handleDecideApproval}
              />
            </div>
          </div>
        )}

        {activeTab === "approvals" && (
          <ApprovalsQueueView approvals={approvals} onDecide={handleDecideApproval} />
        )}

        {activeTab === "knowledge" && (
          <KnowledgeBaseView documents={knowledge} onCreateDoc={handleCreateKnowledge} />
        )}

        {activeTab === "analytics" && <ObservabilityView analytics={analytics} />}

        {activeTab === "workflows" && <WorkflowsView />}
      </main>

      <CreateIncidentModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateIncident}
      />
    </div>
  );
}
