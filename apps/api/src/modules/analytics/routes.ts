import type { FastifyInstance } from "fastify";
import { eq } from "drizzle-orm";
import { db } from "../../db/client.js";
import { incidents, actionApprovals, llmTraces } from "../../db/schema.js";
import { env } from "../../config/env.js";

export async function registerAnalyticsRoutes(app: FastifyInstance) {
  app.get("/api/v1/analytics/overview", async (request) => {
    const query = request.query as { tenantId?: string };
    const tenantId = query.tenantId ?? env.DEFAULT_TENANT_ID;

    const [allIncidents, allApprovals, allTraces] = await Promise.all([
      db.select().from(incidents).where(eq(incidents.tenantId, tenantId)),
      db.select().from(actionApprovals).where(eq(actionApprovals.tenantId, tenantId)),
      db.select().from(llmTraces).where(eq(llmTraces.tenantId, tenantId)),
    ]);

    const totalIncidents = allIncidents.length;
    const awaitingApproval = allIncidents.filter((i) => i.status === "awaiting_approval").length;
    const resolved = allIncidents.filter(
      (i) => i.status === "resolved" || i.status === "auto_resolved"
    ).length;

    const confidences = allIncidents
      .map((i) => i.confidence)
      .filter((c): c is number => typeof c === "number");
    const avgConfidence =
      confidences.length > 0
        ? Number((confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(3))
        : 0;

    const totalTokens = allTraces.reduce(
      (acc, t) => acc + t.promptTokens + t.completionTokens,
      0
    );
    const totalCostUsd = Number(
      allTraces.reduce((acc, t) => acc + t.estimatedCostUsd, 0).toFixed(5)
    );
    const avgLatencyMs =
      allTraces.length > 0
        ? Math.round(
            allTraces.reduce((acc, t) => acc + t.latencyMs, 0) / allTraces.length
          )
        : 0;

    const byCategoryMap = new Map<string, number>();
    const bySeverityMap = new Map<string, number>();
    for (const inc of allIncidents) {
      const cat = inc.category ?? "unclassified";
      const sev = inc.severity ?? "pending";
      byCategoryMap.set(cat, (byCategoryMap.get(cat) ?? 0) + 1);
      bySeverityMap.set(sev, (bySeverityMap.get(sev) ?? 0) + 1);
    }

    return {
      kpis: {
        totalIncidents,
        awaitingApproval,
        resolved,
        pendingApprovals: allApprovals.filter((a) => a.status === "pending").length,
        executedActions: allApprovals.filter((a) => a.status === "executed").length,
        avgConfidence,
        avgLatencyMs,
        totalTokens,
        totalCostUsd,
      },
      byCategory: Array.from(byCategoryMap.entries()).map(([category, count]) => ({
        category,
        count,
      })),
      bySeverity: Array.from(bySeverityMap.entries()).map(([severity, count]) => ({
        severity,
        count,
      })),
      recentTraces: allTraces.slice(0, 20),
    };
  });
}
