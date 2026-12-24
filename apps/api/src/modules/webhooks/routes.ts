import type { FastifyInstance } from "fastify";
import {
  CreateIncidentInputSchema,
  IDEMPOTENCY_HEADER,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verifyWebhookSignature,
} from "@signalops/shared";
import { env } from "../../config/env.js";
import { IncidentService } from "../incidents/service.js";

/**
 * Inbound n8n Webhook Endpoint.
 * Enforces constant-time HMAC-SHA256 verification + replay protection
 * before accepting any external automation payload.
 */
export async function registerWebhookRoutes(app: FastifyInstance) {
  const incidentService = new IncidentService();

  app.post("/api/v1/webhooks/n8n", async (request, reply) => {
    const rawBody =
      (request as unknown as { rawBody?: string }).rawBody ?? JSON.stringify(request.body ?? {});

    const verification = verifyWebhookSignature({
      rawBody,
      signatureHeader: request.headers[SIGNATURE_HEADER] as string | undefined,
      timestampHeader: request.headers[TIMESTAMP_HEADER] as string | undefined,
      secret: env.WEBHOOK_HMAC_SECRET,
    });

    if (!verification.valid) {
      request.log.warn({ reason: verification.reason }, "Rejected unsigned/invalid n8n webhook");
      return reply.code(401).send({
        error: "Webhook signature verification failed",
        reason: verification.reason,
      });
    }

    const headerKey = request.headers[IDEMPOTENCY_HEADER] as string | undefined;
    const body = (request.body ?? {}) as Record<string, unknown>;
    const parsed = CreateIncidentInputSchema.safeParse({
      ...body,
      channel: body.channel ?? "n8n_webhook",
      idempotencyKey: body.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return reply.code(400).send({
        error: "Invalid webhook incident payload",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const result = await incidentService.ingestIncident(parsed.data, "webhook");
    return reply.code(result.deduplicated ? 200 : 202).send({
      accepted: true,
      deduplicated: result.deduplicated,
      incidentId: result.incident.id,
      status: result.incident.status,
    });
  });
}
