"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

interface CreateIncidentModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: {
    channel: string;
    reporterName: string;
    reporterEmail: string;
    title: string;
    description: string;
  }) => Promise<void>;
}

export function CreateIncidentModal({
  open,
  onClose,
  onCreate,
}: CreateIncidentModalProps) {
  const [channel, setChannel] = useState("web_widget");
  const [reporterName, setReporterName] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        channel,
        reporterName: reporterName.trim(),
        reporterEmail: reporterEmail.trim(),
        title: title.trim(),
        description: description.trim(),
      });
      setTitle("");
      setDescription("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al enviar la incidencia");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-[#232838] bg-[#11141d] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#232838] pb-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Plus className="h-4 w-4 text-indigo-400" />
            Crear Incidencia en Vivo
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Nombre del contacto</label>
              <input
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Alex Rivera"
                required
                className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Correo de contacto</label>
              <input
                type="email"
                value={reporterEmail}
                onChange={(e) => setReporterEmail(e.target.value)}
                placeholder="alex.rivera@acme.io"
                required
                className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Canal de entrada</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="web_widget">Widget Web</option>
              <option value="slack">Slack</option>
              <option value="email">Correo electrónico</option>
              <option value="github">GitHub Issues</option>
              <option value="n8n_webhook">Webhook n8n</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Título de la incidencia</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Error HTTP 502 en checkout y conexiones Postgres agotadas"
              minLength={4}
              required
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              Descripción (mínimo 10 caracteres)
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe síntomas, códigos de error (502, 429, ERR_OAUTH_STATE_MISMATCH, Stripe...) e impacto..."
              minLength={10}
              required
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#232838] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? "Encolando..." : "Enviar a Triaje IA"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
