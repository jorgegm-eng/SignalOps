"use client";

import {
  Activity,
  BookOpen,
  CheckCircle2,
  Inbox,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";

export type NavTab = "incidents" | "approvals" | "knowledge" | "analytics" | "workflows";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  sseConnected: boolean;
  pendingApprovalsCount: number;
  simulating: boolean;
  onSimulate: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Inbox }> = [
  { id: "incidents", label: "Bandeja de Incidencias", icon: Inbox },
  { id: "approvals", label: "Aprobaciones (HITL)", icon: CheckCircle2 },
  { id: "knowledge", label: "Base de Conocimiento", icon: BookOpen },
  { id: "analytics", label: "Observabilidad IA", icon: Activity },
  { id: "workflows", label: "Orquestación n8n", icon: Workflow },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  sseConnected,
  pendingApprovalsCount,
  simulating,
  onSimulate,
}: SidebarProps) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-[#232838] bg-[#0d1018] p-4">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-500/40">
          <Sparkles className="h-4 w-4" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-white">SignalOps</div>
          <div className="text-[11px] text-slate-400">Centro de Operaciones IA</div>
        </div>
      </div>

      <button
        onClick={onSimulate}
        disabled={simulating}
        className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-indigo-500 disabled:opacity-60"
      >
        <Zap className="h-3.5 w-3.5" />
        {simulating ? "Simulando..." : "Simular Incidencia en Vivo"}
      </button>

      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                active
                  ? "bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.id === "approvals" && pendingApprovalsCount > 0 && (
                <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-4 rounded-lg border border-[#232838] bg-[#11141d] p-3">
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              sseConnected ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-amber-400"
            }`}
          />
          <span className="font-medium text-slate-200">
            {sseConnected ? "SSE en Vivo Conectado" : "API Desconectada"}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Organización: <code className="text-slate-300">tenant_acme_cloud</code>
        </p>
      </div>
    </aside>
  );
}
