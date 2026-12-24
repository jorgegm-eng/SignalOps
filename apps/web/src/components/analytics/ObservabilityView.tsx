"use client";

import type { AnalyticsOverview } from "@/lib/types";

interface ObservabilityViewProps {
  analytics: AnalyticsOverview | null;
}

export function ObservabilityView({ analytics }: ObservabilityViewProps) {
  const kpis = analytics?.kpis ?? {
    totalIncidents: 0,
    awaitingApproval: 0,
    resolved: 0,
    pendingApprovals: 0,
    executedActions: 0,
    avgConfidence: 0,
    avgLatencyMs: 0,
    totalTokens: 0,
    totalCostUsd: 0,
  };

  const cards = [
    { label: "Total de Incidencias", value: String(kpis.totalIncidents) },
    { label: "Confianza Media IA", value: `${Math.round(kpis.avgConfidence * 100)}%` },
    { label: "Latencia Media de Triaje", value: `${kpis.avgLatencyMs} ms` },
    { label: "Tokens LLM Consumidos", value: kpis.totalTokens.toLocaleString("es-ES") },
    { label: "Coste Estimado LLM", value: `$${kpis.totalCostUsd.toFixed(4)}` },
    { label: "Acciones n8n Ejecutadas", value: String(kpis.executedActions) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-white">Observabilidad IA y Trazas LLM</h1>
        <p className="text-xs text-slate-400">
          Consumo de tokens en tiempo real, latencia del modelo, cumplimiento de esquemas Zod y
          desglose operativo de ejecuciones.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[#232838] bg-[#11141d] p-4"
          >
            <div className="text-xs text-slate-400">{c.label}</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
              {c.value}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#232838] bg-[#11141d] p-4">
        <h2 className="mb-3 text-sm font-semibold text-white">Trazas Recientes de Ejecución LLM</h2>
        {!analytics || analytics.recentTraces.length === 0 ? (
          <p className="text-xs text-slate-500">Todavía no se han registrado trazas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#232838] text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Proveedor / Modelo</th>
                  <th className="py-2 pr-4">Tokens (ent/sal)</th>
                  <th className="py-2 pr-4">Latencia</th>
                  <th className="py-2 pr-4">Coste</th>
                  <th className="py-2">Guardrail Zod</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232838] text-slate-300">
                {analytics.recentTraces.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2 pr-4 font-mono text-[11px]">
                      {t.provider} / {t.model}
                    </td>
                    <td className="py-2 pr-4">
                      {t.promptTokens} / {t.completionTokens}
                    </td>
                    <td className="py-2 pr-4">{t.latencyMs} ms</td>
                    <td className="py-2 pr-4">${t.estimatedCostUsd.toFixed(5)}</td>
                    <td className="py-2">
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                        {t.schemaValid ? "VÁLIDO" : "ERROR"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
