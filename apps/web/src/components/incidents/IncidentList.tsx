"use client";

import type { IncidentRecord } from "@/lib/types";

interface IncidentListProps {
  incidents: IncidentRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const STATUS_LABELS: Record<string, string> = {
  queued: "en cola",
  triaging: "analizando IA",
  awaiting_approval: "esperando aprobación",
  auto_resolved: "auto-resuelta",
  resolved: "resuelta",
  escalated: "escalada",
  failed: "fallida",
};

const SEVERITY_LABELS: Record<string, string> = {
  critical: "crítica",
  high: "alta",
  medium: "media",
  low: "baja",
};

function severityBadge(severity: string | null) {
  switch (severity) {
    case "critical":
      return "bg-rose-500/20 text-rose-300 ring-rose-500/40";
    case "high":
      return "bg-amber-500/20 text-amber-300 ring-amber-500/40";
    case "medium":
      return "bg-sky-500/20 text-sky-300 ring-sky-500/40";
    case "low":
      return "bg-emerald-500/20 text-emerald-300 ring-emerald-500/40";
    default:
      return "bg-slate-500/20 text-slate-300 ring-slate-500/30";
  }
}

export function IncidentList({ incidents, selectedId, onSelect }: IncidentListProps) {
  if (incidents.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-[#232838] p-6 text-center">
        <p className="text-sm font-medium text-slate-300">No hay incidencias todavía</p>
        <p className="mt-1 text-xs text-slate-500">
          Pulsa «Simular Incidencia en Vivo» o «+ Nueva Incidencia» para ver en acción al
          Agente de IA con Hybrid RAG.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {incidents.map((inc) => {
        const isSelected = inc.id === selectedId;
        const badgeText = inc.severity
          ? (SEVERITY_LABELS[inc.severity] ?? inc.severity)
          : (STATUS_LABELS[inc.status] ?? inc.status);

        return (
          <button
            key={inc.id}
            onClick={() => onSelect(inc.id)}
            className={`w-full rounded-xl border p-3.5 text-left transition ${
              isSelected
                ? "border-indigo-500/50 bg-indigo-500/10"
                : "border-[#232838] bg-[#11141d] hover:border-slate-700 hover:bg-[#151925]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${severityBadge(
                  inc.severity
                )}`}
              >
                {badgeText}
              </span>
              <span className="text-[11px] text-slate-500">
                {inc.channel} · {new Date(inc.createdAt).toLocaleTimeString("es-ES")}
              </span>
            </div>
            <h3 className="mt-2 line-clamp-1 text-sm font-medium text-slate-100">
              {inc.title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-400">{inc.description}</p>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
              <span>{inc.reporterName}</span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300">
                {STATUS_LABELS[inc.status] ?? inc.status}
                {typeof inc.confidence === "number"
                  ? ` · ${Math.round(inc.confidence * 100)}% conf.`
                  : ""}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
