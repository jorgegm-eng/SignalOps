"use client";

import { Check, FileText, ShieldAlert, Sparkles, X } from "lucide-react";
import type { IncidentDetail } from "@/lib/types";

interface IncidentDetailPanelProps {
  detail: IncidentDetail | null;
  onDecideApproval: (approvalId: string, decision: "approved" | "rejected") => Promise<void>;
}

export function IncidentDetailPanel({
  detail,
  onDecideApproval,
}: IncidentDetailPanelProps) {
  if (!detail) {
    return (
      <div className="flex h-full min-h-[420px] items-center justify-center rounded-xl border border-[#232838] bg-[#11141d] p-8 text-center">
        <div>
          <Sparkles className="mx-auto h-7 w-7 text-indigo-400/70" />
          <p className="mt-3 text-sm font-medium text-slate-200">
            Select an incident to inspect AI triage &amp; RAG citations
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Review root-cause hypotheses, verified runbook excerpts, and approve n8n actions.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-[#232838] bg-[#11141d] p-5">
      <div className="border-b border-[#232838] pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-medium text-indigo-300">
            {detail.category ?? "triaging"}
          </span>
          <span className="rounded bg-white/5 px-2 py-0.5 uppercase text-slate-300">
            {detail.severity ?? "pending"}
          </span>
          <span>· {detail.reporterName}</span>
          <span>({detail.reporterEmail})</span>
        </div>
        <h2 className="mt-2 text-lg font-semibold text-white">{detail.title}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{detail.description}</p>
      </div>

      {/* Root Cause & Reasoning Trace */}
      <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            AI Root-Cause Hypothesis
          </h3>
          {typeof detail.confidence === "number" && (
            <span className="text-xs font-medium text-emerald-300">
              Confidence: {Math.round(detail.confidence * 100)}%
            </span>
          )}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-200">
          {detail.rootCauseHypothesis ?? "AI Worker is currently analyzing this incident..."}
        </p>

        {detail.reasoningSteps.length > 0 && (
          <ol className="mt-3 space-y-1 border-t border-indigo-500/20 pt-2.5 text-[11px] text-slate-300">
            {detail.reasoningSteps.map((step, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-mono text-indigo-400">{i + 1}.</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Hybrid RAG Citations */}
      {detail.citations.length > 0 && (
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <FileText className="h-3.5 w-3.5" />
            Verified Hybrid RAG Citations (pgvector + RRF)
          </h3>
          <div className="space-y-2">
            {detail.citations.map((cit, idx) => (
              <div
                key={`${cit.documentId}-${idx}`}
                className="rounded-lg border border-[#232838] bg-[#171b26] p-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">{cit.documentTitle}</span>
                  <span className="font-mono text-[11px] text-emerald-400">
                    RRF {cit.score}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{cit.excerpt}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Human-in-the-Loop Action Approvals */}
      <div>
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <ShieldAlert className="h-3.5 w-3.5" />
          Human-in-the-Loop Proposed Actions (n8n Dispatch)
        </h3>
        <div className="space-y-2">
          {detail.approvals.map((app) => (
            <div
              key={app.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[#232838] bg-[#171b26] p-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">{app.title}</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                    {app.actionType}
                  </span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] uppercase text-amber-300">
                    {app.riskLevel} risk
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{app.rationale}</p>
              </div>

              {app.status === "pending" ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    onClick={() => onDecideApproval(app.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => onDecideApproval(app.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              ) : (
                <span className="shrink-0 rounded-md bg-white/5 px-2.5 py-1 text-[11px] font-medium capitalize text-slate-300">
                  {app.status}
                  {app.n8nExecutionStatus ? ` · ${app.n8nExecutionStatus}` : ""}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Draft Customer Reply */}
      {detail.suggestedReply && (
        <div className="rounded-lg border border-[#232838] bg-[#0e111a] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            AI Drafted Customer Reply
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
            {detail.suggestedReply}
          </p>
        </div>
      )}
    </div>
  );
}
