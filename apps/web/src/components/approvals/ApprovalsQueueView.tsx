"use client";

import { Check, ShieldAlert, X } from "lucide-react";
import type { ApprovalRecord } from "@/lib/types";

interface ApprovalsQueueViewProps {
  approvals: ApprovalRecord[];
  onDecide: (id: string, decision: "approved" | "rejected") => Promise<void>;
}

const STATUS_ES: Record<string, string> = {
  pending: "pendiente",
  approved: "aprobada",
  rejected: "rechazada",
  executed: "ejecutada",
  failed: "fallida",
};

export function ApprovalsQueueView({ approvals, onDecide }: ApprovalsQueueViewProps) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-white">Aprobaciones Human-in-the-Loop</h1>
        <p className="text-xs text-slate-400">
          Las acciones de riesgo medio o alto propuestas por la IA requieren revisión explícita
          antes de despachar el webhook firmado hacia n8n.
        </p>
      </div>

      {approvals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#232838] p-8 text-center text-xs text-slate-500">
          No hay aprobaciones pendientes. Simula o crea una incidencia para probar la cola HITL.
        </div>
      ) : (
        <div className="space-y-2.5">
          {approvals.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#232838] bg-[#11141d] p-4 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                  <span className="text-sm font-medium text-white">{item.title}</span>
                  <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {item.actionType}
                  </span>
                  <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] uppercase text-amber-300">
                    riesgo {item.riskLevel}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{item.rationale}</p>
                <div className="text-[11px] text-slate-500">
                  Estado: <span className="text-slate-300">{STATUS_ES[item.status] ?? item.status}</span>
                  {item.reviewerName ? ` · Revisado por ${item.reviewerName}` : ""}
                  {item.n8nExecutionStatus ? ` · n8n: ${item.n8nExecutionStatus}` : ""}
                </div>
              </div>

              {item.status === "pending" && (
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={() => onDecide(item.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" /> Aprobar y Despachar
                  </button>
                  <button
                    onClick={() => onDecide(item.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                  >
                    <X className="h-3.5 w-3.5" /> Rechazar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
