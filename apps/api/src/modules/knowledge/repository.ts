import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { knowledgeDocuments, knowledgeChunks } from "../../db/schema.js";
import type { CreateKnowledgeDocInput } from "@signalops/shared";

/**
 * Overlapping text chunker (~600 chars with 100 char overlap) so technical
 * paragraphs retain context across chunk boundaries during Hybrid RAG retrieval.
 */
function chunkText(content: string, chunkSize = 600, overlap = 100): string[] {
  const cleaned = content.trim();
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    const end = Math.min(start + chunkSize, cleaned.length);
    chunks.push(cleaned.slice(start, end).trim());
    if (end >= cleaned.length) break;
    start = end - overlap;
  }
  return chunks;
}

function embedLocal(text: string, dims = 256): number[] {
  const vec = new Array<number>(dims).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúñ_-]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % dims;
    const sign = (hash & 1) === 0 ? 1 : -1;
    vec[idx] = (vec[idx] ?? 0) + sign;
  }
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export class KnowledgeRepository {
  async list(tenantId: string) {
    return db
      .select()
      .from(knowledgeDocuments)
      .where(eq(knowledgeDocuments.tenantId, tenantId))
      .orderBy(desc(knowledgeDocuments.createdAt));
  }

  async createAndIndex(input: CreateKnowledgeDocInput) {
    const chunks = chunkText(input.content);
    const [doc] = await db
      .insert(knowledgeDocuments)
      .values({
        tenantId: input.tenantId,
        title: input.title,
        sourceType: input.sourceType,
        tags: input.tags,
        content: input.content,
        chunkCount: chunks.length,
      })
      .returning();

    if (!doc) {
      throw new Error("Failed to insert knowledge document");
    }

    for (let i = 0; i < chunks.length; i++) {
      const chunkContent = chunks[i]!;
      await db.insert(knowledgeChunks).values({
        tenantId: input.tenantId,
        documentId: doc.id,
        chunkIndex: i,
        content: `${input.title}\n${chunkContent}`,
        embedding: embedLocal(`${input.title} ${input.tags.join(" ")} ${chunkContent}`),
      });
    }

    return doc;
  }

  async deleteById(id: string) {
    const [deleted] = await db
      .delete(knowledgeDocuments)
      .where(eq(knowledgeDocuments.id, id))
      .returning();
    return deleted ?? null;
  }
}
