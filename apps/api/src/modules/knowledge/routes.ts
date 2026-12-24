import type { FastifyInstance } from "fastify";
import { CreateKnowledgeDocInputSchema } from "@signalops/shared";
import { env } from "../../config/env.js";
import { eventBus } from "../../infra/event-bus.js";
import { KnowledgeRepository } from "./repository.js";

export async function registerKnowledgeRoutes(app: FastifyInstance) {
  const repo = new KnowledgeRepository();

  app.get("/api/v1/knowledge", async (request) => {
    const query = request.query as { tenantId?: string };
    const items = await repo.list(query.tenantId ?? env.DEFAULT_TENANT_ID);
    return { items };
  });

  app.post("/api/v1/knowledge", async (request, reply) => {
    const parsed = CreateKnowledgeDocInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid knowledge document",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const doc = await repo.createAndIndex(parsed.data);
    await eventBus.publish({
      type: "knowledge.indexed",
      tenantId: doc.tenantId,
      timestamp: new Date().toISOString(),
      summary: `Indexed knowledge runbook: ${doc.title} (${doc.chunkCount} chunks)`,
      data: { documentId: doc.id, chunkCount: doc.chunkCount },
    });

    return reply.code(201).send({ document: doc });
  });

  app.delete("/api/v1/knowledge/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const deleted = await repo.deleteById(id);
    if (!deleted) {
      return reply.code(404).send({ error: "Document not found" });
    }
    return { deleted: true, id: deleted.id };
  });
}
