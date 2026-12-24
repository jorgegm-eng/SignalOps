import type { FastifyInstance } from "fastify";
import { CreateIncidentInputSchema, IDEMPOTENCY_HEADER } from "@signalops/shared";
import { env } from "../../config/env.js";
import { IncidentService } from "./service.js";

const DEMO_SCENARIOS = [
  {
    channel: "slack" as const,
    reporterName: "Elena Morales (VP Eng @ FinTechCo)",
    reporterEmail: "elena.morales@fintechco.io",
    title: "Pico de errores HTTP 502 en producción + conexiones PostgreSQL agotadas",
    description:
      "Desde las 14:05 UTC nuestra API de checkout en EU devuelve HTTP 502 Bad Gateway en el 35% de las peticiones. Los logs muestran 'FATAL: remaining connection slots are reserved'. Varios comercios enterprise están bloqueados.",
  },
  {
    channel: "email" as const,
    reporterName: "Marcos Vance (IT Admin @ Northstar)",
    reporterEmail: "mvance@northstar-corp.com",
    title: "Fallo en inicio de sesión SSO Enterprise con ERR_OAUTH_STATE_MISMATCH",
    description:
      "Tras activar el nuevo gateway Okta SAML/OAuth2, más de 40 empleados entran en bucle infinito de redirecciones con ERR_OAUTH_STATE_MISMATCH justo después de autenticarse en Chrome y Edge.",
  },
  {
    channel: "github" as const,
    reporterName: "Sofía Chen (Platform Engineer)",
    reporterEmail: "sofia@cloudscale.dev",
    title: "Cargos duplicados de facturas Stripe tras tormenta de reintentos webhook",
    description:
      "Un cliente reportó haber sido cobrado dos veces en la factura #INV-88412 tras un pico de latencia de 4 segundos en el worker de facturación. Stripe muestra dos entregas idénticas de invoice.payment_succeeded.",
  },
  {
    channel: "web_widget" as const,
    reporterName: "David Ruiz (Automation Lead)",
    reporterEmail: "druiz@logistics-ai.es",
    title: "Sincronización en n8n bloqueada con HTTP 429 Too Many Requests cada hora",
    description:
      "Nuestro workflow horario de n8n para sincronizar clientes falla con HTTP 429 Too Many Requests al enviar 180 registros en paralelo. Necesitamos guía sobre límites de tasa y envío por lotes.",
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
