import { and, desc, eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { actionApprovals, incidents } from "../../db/schema.js";

export class ApprovalRepository {
  async list(params: { tenantId: string; status?: string }) {
    const conditions = [eq(actionApprovals.tenantId, params.tenantId)];
    if (params.status && params.status !== "all") {
      conditions.push(eq(actionApprovals.status, params.status));
    }

    return db
      .select()
      .from(actionApprovals)
      .where(and(...conditions))
      .orderBy(desc(actionApprovals.createdAt))
      .limit(100);
  }

  async findById(id: string) {
    const [row] = await db
      .select()
      .from(actionApprovals)
      .where(eq(actionApprovals.id, id))
      .limit(1);
    return row ?? null;
  }

  async recordDecision(params: {
    id: string;
    status: "approved" | "rejected";
    reviewerName: string;
    reviewerNote?: string;
  }) {
    const [updated] = await db
      .update(actionApprovals)
      .set({
        status: params.status,
        reviewerName: params.reviewerName,
        reviewerNote: params.reviewerNote,
        decidedAt: new Date(),
      })
      .where(eq(actionApprovals.id, params.id))
      .returning();

    return updated ?? null;
  }

  async markIncidentResolvedIfNoPending(incidentId: string) {
    const remaining = await db
      .select()
      .from(actionApprovals)
      .where(
        and(eq(actionApprovals.incidentId, incidentId), eq(actionApprovals.status, "pending"))
      );

    if (remaining.length === 0) {
      await db
        .update(incidents)
        .set({ status: "resolved", resolvedAt: new Date(), updatedAt: new Date() })
        .where(eq(incidents.id, incidentId));
    }
  }
}
