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
    { label: "Total Incidents", value: String(kpis.totalIncidents) },
    { label: "Avg AI Confidence", value: `${Math.round(kpis.avgConfidence * 100)}%` },
    { label: "Avg Triage Latency", value: `${kpis.avgLatencyMs} ms` },
    { label: "Total LLM Tokens", value: kpis.totalTokens.toLocaleString() },
    { label: "Estimated LLM Cost", value: `$${kpis.totalCostUsd.toFixed(4)}` },
    { label: "Executed n8n Actions", value: String(kpis.executedActions) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-white">AI Observability &amp; LLM Traces</h1>
        <p className="text-xs text-slate-400">
          Real-time token consumption, model latency, structured-output schema compliance, and
          incident classification breakdown.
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
        <h2 className="mb-3 text-sm font-semibold text-white">Recent LLM Execution Traces</h2>
        {!analytics || analytics.recentTraces.length === 0 ? (
          <p className="text-xs text-slate-500">No traces recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#232838] text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Provider / Model</th>
                  <th className="py-2 pr-4">Tokens (in/out)</th>
                  <th className="py-2 pr-4">Latency</th>
                  <th className="py-2 pr-4">Cost</th>
                  <th className="py-2">Zod Guardrail</th>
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
                        {t.schemaValid ? "VALID" : "FAILED"}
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
