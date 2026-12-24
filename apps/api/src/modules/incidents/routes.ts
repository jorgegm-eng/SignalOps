import type { FastifyInstance } from "fastify";
import { CreateIncidentInputSchema, IDEMPOTENCY_HEADER } from "@signalops/shared";
import { env } from "../../config/env.js";
import { IncidentService } from "./service.js";

const DEMO_SCENARIOS = [
  {
    channel: "slack" as const,
    reporterName: "Elena Morales (VP Eng @ FinTechCo)",
    reporterEmail: "elena.morales@fintechco.io",
    title: "Production HTTP 502 spike + PostgreSQL connection slots exhausted",
    description:
      "Since 14:05 UTC our EU checkout API is returning HTTP 502 Bad Gateway on 35% of requests. Logs show 'FATAL: remaining connection slots are reserved for non-replication superuser connections'. Multiple enterprise merchants are blocked.",
  },
  {
    channel: "email" as const,
    reporterName: "Marcus Vance (IT Admin @ Northstar)",
    reporterEmail: "mvance@northstar-corp.com",
    title: "Enterprise SSO login failing with ERR_OAUTH_STATE_MISMATCH",
    description:
      "After enabling our new Okta SAML/OAuth2 gateway, 40+ employees hit an infinite redirect loop and ERR_OAUTH_STATE_MISMATCH right after authenticating. Reproducible on Chrome and Edge.",
  },
  {
    channel: "github" as const,
    reporterName: "Sofia Chen (Platform Engineer)",
    reporterEmail: "sofia@cloudscale.dev",
    title: "Duplicate Stripe invoice charges after webhook retry storm",
    description:
      "A customer reported being billed twice for invoice #INV-88412 following a 4-second latency spike on our billing worker. Stripe dashboard shows two identical invoice.payment_succeeded deliveries.",
  },
  {
    channel: "web_widget" as const,
    reporterName: "David Ruiz (Automation Lead)",
    reporterEmail: "druiz@logistics-ai.es",
    title: "n8n sync hitting HTTP 429 Too Many Requests every hour",
    description:
      "Our hourly n8n customer sync workflow is failing with HTTP 429 Too Many Requests when pushing 180 records in parallel. Need guidance on rate limit headers and batching.",
  },
];

export async function registerIncidentRoutes(app: FastifyInstance) {
  const service = new IncidentService();

  app.get("/api/v1/incidents", async (request) => {
    const query = request.query as { tenantId?: string; status?: string; limit?: string };
    const items = await service.listIncidents({
      tenantId: query.tenantId ?? env.DEFAULT_TENANT_ID,
      status: query.status,
      limit: query.limit ? Number(query.limit) : 50,
    });
    return { items };
  });

  app.get("/api/v1/incidents/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const details = await service.getIncidentDetails(id);
    if (!details) {
      return reply.code(404).send({ error: "Incident not found" });
    }
    return details;
  });

  app.post("/api/v1/incidents", async (request, reply) => {
    const headerKey = request.headers[IDEMPOTENCY_HEADER] as string | undefined;
    const rawBody = (request.body ?? {}) as Record<string, unknown>;
    const parsed = CreateIncidentInputSchema.safeParse({
      ...rawBody,
      idempotencyKey: rawBody.idempotencyKey ?? headerKey,
    });

    if (!parsed.success) {
      return reply.code(400).send({
        error: "Validation failed",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const result = await service.ingestIncident(parsed.data, "api");
    return reply.code(result.deduplicated ? 200 : 202).send(result);
  });

  /**
   * One-click live incident simulator so recruiters/evaluators can test
   * the full event-driven pipeline (API -> Redis -> AI Worker -> RAG -> HITL) in 5 seconds.
   */
  app.post("/api/v1/incidents/simulate", async (request, reply) => {
    const body = (request.body ?? {}) as { scenarioIndex?: number; tenantId?: string };
    const idx =
      typeof body.scenarioIndex === "number"
        ? Math.abs(body.scenarioIndex) % DEMO_SCENARIOS.length
        : Math.floor(Math.random() * DEMO_SCENARIOS.length);
    const scenario = DEMO_SCENARIOS[idx] ?? DEMO_SCENARIOS[0]!;

    const result = await service.ingestIncident(
      {
        tenantId: body.tenantId ?? env.DEFAULT_TENANT_ID,
        channel: scenario.channel,
        reporterName: scenario.reporterName,
        reporterEmail: scenario.reporterEmail,
        title: scenario.title,
        description: scenario.description,
        externalId: `sim-${Date.now()}`,
        metadata: { simulated: true, scenarioIndex: idx },
      },
      "simulation"
    );

    return reply.code(202).send(result);
  });
}
