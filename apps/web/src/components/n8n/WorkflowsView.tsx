"use client";

import { ArrowRight, Lock, Workflow } from "lucide-react";

export function WorkflowsView() {
  const workflows = [
    {
      file: "infra/n8n/workflows/01-inbound-incident-triage.json",
      name: "01 — Ingesta y Triaje de Incidencias",
      direction: "Slack / Email / GitHub → n8n → SignalOps API",
      security: "HMAC-SHA256 + Ventana Anti-Replay (300s) + Clave de Idempotencia",
      endpoint: "POST /api/v1/webhooks/n8n",
    },
    {
      file: "infra/n8n/workflows/02-outbound-action-dispatcher.json",
      name: "02 — Despachador de Acciones Aprobadas",
      direction: "SignalOps AI Worker → n8n → GitHub / Slack / Email",
      security: "Payload de Salida Firmado + Enrutador Switch por Tipo de Acción",
      endpoint: "POST http://localhost:5678/webhook/signalops-action-dispatch",
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-white">Orquestación Externa con n8n</h1>
        <p className="text-xs text-slate-400">
          Las integraciones con canales externos están desacopladas del núcleo mediante
          workflows versionados de n8n autenticados con firmas HMAC-SHA256 en tiempo constante.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {workflows.map((wf) => (
          <div
            key={wf.file}
            className="space-y-3 rounded-xl border border-[#232838] bg-[#11141d] p-5"
          >
            <div className="flex items-center gap-2 text-indigo-300">
              <Workflow className="h-4 w-4" />
              <h2 className="text-sm font-semibold text-white">{wf.name}</h2>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
              <span>{wf.direction}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              <span>{wf.security}</span>
            </div>
            <div className="rounded-lg bg-[#090b10] p-2.5 font-mono text-[11px] text-slate-400">
              <div>{wf.endpoint}</div>
              <div className="mt-1 text-slate-500">{wf.file}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
