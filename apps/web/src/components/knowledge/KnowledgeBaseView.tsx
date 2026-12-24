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
  const [tagsRaw, setTagsRaw] = useState("infrastructure, kubernetes");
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
          <h1 className="text-lg font-semibold text-white">Knowledge Base (pgvector RAG)</h1>
          <p className="text-xs text-slate-400">
            Indexed runbooks, postmortems, and SLA policies queried via Hybrid Semantic +
            Lexical RRF retrieval.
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
                {doc.chunkCount} chunks · {doc.sourceType}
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
          Ingest &amp; Vectorize Runbook
        </h2>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Document Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Runbook: Redis Eviction & Cache Stampede"
            className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Source Type</label>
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
            <label className="mb-1 block text-xs text-slate-400">Tags (comma separated)</label>
            <input
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Technical Content (min 30 chars)
          </label>
          <textarea
            rows={6}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Describe error codes, diagnostic commands, root causes, and remediation steps..."
            className="w-full rounded-lg border border-[#232838] bg-[#090b10] px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
            required
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          {submitting ? "Chunking & Indexing..." : "Index into pgvector"}
        </button>
      </form>
    </div>
  );
}
