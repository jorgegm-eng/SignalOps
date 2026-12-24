import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { incidents, actionApprovals, llmTraces } from "../../db/schema.js";
import type { CreateIncidentInput } from "@signalops/shared";

export class IncidentRepository {
  async findByIdempotencyKey(tenantId: string, idempotencyKey: string) {
    const [row] = await db
      .select()
      .from(incidents)
      .where(
        and(eq(incidents.tenantId, tenantId), eq(incidents.idempotencyKey, idempotencyKey))
      )
      .limit(1);
    return row ?? null;
  }

  async create(input: CreateIncidentInput) {
    const [created] = await db
      .insert(incidents)
      .values({
        tenantId: input.tenantId,
        externalId: input.externalId,
        idempotencyKey: input.idempotencyKey,
        channel: input.channel,
        reporterName: input.reporterName,
        reporterEmail: input.reporterEmail,
        title: input.title,
        description: input.description,
        metadata: input.metadata ?? {},
        status: "queued",
      })
      .returning();

    if (!created) {
      throw new Error("Failed to insert incident record");
    }
    return created;
  }

  async list(params: { tenantId: string; status?: string; limit?: number }) {
    const conditions = [eq(incidents.tenantId, params.tenantId)];
    if (params.status && params.status !== "all") {
      conditions.push(eq(incidents.status, params.status));
    }

    return db
      .select()
      .from(incidents)
      .where(and(...conditions))
      .orderBy(desc(incidents.createdAt))
      .limit(params.limit ?? 50);
  }

  async findByIdWithDetails(id: string) {
    const [incident] = await db.select().from(incidents).where(eq(incidents.id, id)).limit(1);
    if (!incident) return null;

    const [approvals, traces] = await Promise.all([
      db
        .select()
        .from(actionApprovals)
        .where(eq(actionApprovals.incidentId, id))
        .orderBy(desc(actionApprovals.createdAt)),
      db
        .select()
        .from(llmTraces)
        .where(eq(llmTraces.incidentId, id))
        .orderBy(desc(llmTraces.createdAt)),
    ]);

    return {
      ...incident,
      approvals,
      traces,
    };
  }
}
