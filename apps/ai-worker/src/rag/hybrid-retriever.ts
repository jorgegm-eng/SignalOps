import type { Pool } from "pg";
import type { RagCitation } from "@signalops/shared";
import { embedTextLocal } from "./embeddings.js";

export interface RankedChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
  score: number;
}

/**
 * Pure Reciprocal Rank Fusion (RRF) combiner:
 *   RRF(d) = Σ 1 / (k + rank_i(d))
 * Fuses dense semantic rankings with lexical rankings so exact error codes
 * (e.g., ERR_OAUTH_STATE_MISMATCH, HTTP 502) and conceptual paraphrases both surface.
 */
export function fuseWithRrf(
  semanticRanked: RankedChunk[],
  lexicalRanked: RankedChunk[],
  topK = 3,
  k = 60
): RagCitation[] {
  const fused = new Map<string, { chunk: RankedChunk; rrfScore: number }>();

  const accumulate = (list: RankedChunk[]) => {
    list.forEach((chunk, index) => {
      const contribution = 1 / (k + index + 1);
      const existing = fused.get(chunk.chunkId);
      if (existing) {
        existing.rrfScore += contribution;
      } else {
        fused.set(chunk.chunkId, { chunk, rrfScore: contribution });
      }
    });
  };

  accumulate(semanticRanked);
  accumulate(lexicalRanked);

  const sorted = Array.from(fused.values())
    .sort((a, b) => b.rrfScore - a.rrfScore)
    .slice(0, topK);

  const maxPossible = 2 / (k + 1);
  return sorted.map(({ chunk, rrfScore }) => ({
    documentId: chunk.documentId,
    documentTitle: chunk.documentTitle,
    chunkIndex: chunk.chunkIndex,
    excerpt: chunk.content.slice(0, 260).trim(),
    score: Number(Math.min(1, rrfScore / maxPossible).toFixed(3)),
    retrievalMethod: "hybrid_rrf",
  }));
}

export async function retrieveHybridContext(params: {
  pool: Pool;
  tenantId: string;
  query: string;
  topK?: number;
}): Promise<RagCitation[]> {
  const { pool, tenantId, query, topK = 3 } = params;
  const queryVec = `[${embedTextLocal(query).join(",")}]`;

  const [semanticRes, lexicalRes] = await Promise.all([
    pool.query<{
      chunk_id: string;
      document_id: string;
      document_title: string;
      chunk_index: number;
      content: string;
      score: number;
    }>(
      `
      SELECT
        kc.id AS chunk_id,
        kc.document_id,
        kd.title AS document_title,
        kc.chunk_index,
        kc.content,
        GREATEST(0, 1 - (kc.embedding <=> $1::vector)) AS score
      FROM knowledge_chunks kc
      INNER JOIN knowledge_documents kd ON kd.id = kc.document_id
      WHERE kc.tenant_id = $2
      ORDER BY kc.embedding <=> $1::vector ASC
      LIMIT 8
      `,
      [queryVec, tenantId]
    ),
    pool.query<{
      chunk_id: string;
      document_id: string;
      document_title: string;
      chunk_index: number;
      content: string;
      score: number;
    }>(
      `
      SELECT
        kc.id AS chunk_id,
        kc.document_id,
        kd.title AS document_title,
        kc.chunk_index,
        kc.content,
        ts_rank(to_tsvector('simple', kc.content), plainto_tsquery('simple', $1)) AS score
      FROM knowledge_chunks kc
      INNER JOIN knowledge_documents kd ON kd.id = kc.document_id
      WHERE kc.tenant_id = $2
      ORDER BY score DESC
      LIMIT 8
      `,
      [query, tenantId]
    ),
  ]);

  const toRanked = (rows: typeof semanticRes.rows): RankedChunk[] =>
    rows.map((r) => ({
      chunkId: r.chunk_id,
      documentId: r.document_id,
      documentTitle: r.document_title,
      chunkIndex: r.chunk_index,
      content: r.content,
      score: Number(r.score ?? 0),
    }));

  return fuseWithRrf(toRanked(semanticRes.rows), toRanked(lexicalRes.rows), topK);
}
