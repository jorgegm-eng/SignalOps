import type { FastifyInstance } from "fastify";
import { ApprovalDecisionInputSchema } from "@signalops/shared";
import { env } from "../../config/env.js";
import { ApprovalService } from "./service.js";

export async function registerApprovalRoutes(app: FastifyInstance) {
  const service = new ApprovalService();

  app.get("/api/v1/approvals", async (request) => {
    const query = request.query as { tenantId?: string; status?: string };
    const items = await service.listApprovals({
      tenantId: query.tenantId ?? env.DEFAULT_TENANT_ID,
      status: query.status,
    });
    return { items };
  });

  app.post("/api/v1/approvals/:id/decision", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = ApprovalDecisionInputSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid approval decision payload",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const result = await service.decideApproval(id, parsed.data);
    if ("error" in result) {
      return reply.code(result.statusCode).send({ error: result.error });
    }
    return reply.code(200).send({ approval: result.approval });
  });
}
