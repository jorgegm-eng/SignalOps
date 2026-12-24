"use client";

import { useState } from "react";
import { BookOpen, Plus } from "lucide-react";
import type { KnowledgeDocRecord } from "@/lib/types";

interface KnowledgeBaseViewProps {
  documents: KnowledgeDocRecord[];
  onCreateDoc: (input: {
    title: string;
    sourceType: string;
    tags: string[];
    content: string;
  }) => Promise<void>;
}

export function KnowledgeBaseView({ documents, onCreateDoc }: KnowledgeBaseViewProps) {
  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState("runbook");
  const [tagsRaw, setTagsRaw] = useState("infraestructura, kubernetes");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || content.trim().length < 30) return;
    setSubmitting(true);
    try {
      await onCreateDoc({
        title: title.trim(),
        sourceType,
        tags: tagsRaw
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        content: content.trim(),
      });
      setTitle("");
      setContent("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <div>
          <h1 className="text-lg font-semibold text-white">Base de Conocimiento (pgvector RAG)</h1>
          <p className="text-xs text-slate-400">
            Runbooks, postmortems y políticas SLA indexados y consultados mediante búsqueda
            híbrida semántica + léxica con Reciprocal Rank Fusion (RRF).
          </p>
        </div>

        {documents.map((doc) => (
          <div
            key={doc.id}
            className="rounded-xl border border-[#232838] bg-[#11141d] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-400" />
                <h3 className="text-sm font-medium text-white">{doc.title}</h3>
              </div>
              <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                {doc.chunkCount} fragmentos · {doc.sourceType}
              </span>
            </div>
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">
              {doc.content}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {doc.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-white/5 px-2 py-0.5 text-[10px] text-slate-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        className="h-fit space-y-3 rounded-xl border border-[#232838] bg-[#11141d] p-5 lg:col-span-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Plus className="h-4 w-4 text-indigo-400" />
          Indexar y Vectorizar Runbook
        </h2>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Título del documento</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Runbook: Evicción en Redis y Cache Stampede"
            className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Tipo de fuente</label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            >
              <option value="runbook">runbook</option>
              <option value="postmortem">postmortem</option>
              <option value="api_docs">api_docs</option>
              <option value="sla_policy">sla_policy</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Etiquetas (por comas)</label>
            <input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Contenido técnico (mínimo 30 caracteres)
          </label>
          <textarea
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Describe códigos de error, comandos de diagnóstico, causas raíz y pasos de remediación..."
            className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {submitting ? "Fragmentando e indexando..." : "Indexar en pgvector"}
        </button>
      </form>
    </div>
  );
}
