import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./config/env.js";
import { pool } from "./db/client.js";
import { eventBus } from "./infra/event-bus.js";
import { registerIncidentRoutes } from "./modules/incidents/routes.js";
import { registerApprovalRoutes } from "./modules/approvals/routes.js";
import { registerKnowledgeRoutes } from "./modules/knowledge/routes.js";
import { registerWebhookRoutes } from "./modules/webhooks/routes.js";
import { registerAnalyticsRoutes } from "./modules/analytics/routes.js";
import { registerEvalRoutes } from "./modules/evals/routes.js";
import { registerStreamRoutes } from "./modules/stream/routes.js";

export async function buildServer() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === "production" ? "info" : "debug",
    },
  });

  await app.register(cors, {
    origin: env.CORS_ORIGIN,
    credentials: true,
  });

  /**
   * Preserve exact raw JSON body on requests so HMAC-SHA256 webhook verification
   * hashes the exact byte payload sent by n8n.
   */
  app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
    const raw = typeof body === "string" ? body : body.toString("utf8");
    (req as unknown as { rawBody?: string }).rawBody = raw;
    if (!raw) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(raw));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  app.get("/health", async () => {
    let dbHealthy = false;
    try {
      await pool.query("SELECT 1");
      dbHealthy = true;
    } catch {
      dbHealthy = false;
    }
    return {
      status: dbHealthy ? "ok" : "degraded",
      service: "@signalops/api",
      dbHealthy,
      timestamp: new Date().toISOString(),
    };
  });

  await registerIncidentRoutes(app);
  await registerApprovalRoutes(app);
  await registerKnowledgeRoutes(app);
  await registerWebhookRoutes(app);
  await registerAnalyticsRoutes(app);
  await registerEvalRoutes(app);
  await registerStreamRoutes(app);

  return app;
}

async function start() {
  await eventBus.start();
  const app = await buildServer();

  const shutdown = async () => {
    app.log.info("Shutting down SignalOps Core API...");
    await app.close();
    await eventBus.close();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: env.API_PORT, host: env.API_HOST });
  app.log.info(`SignalOps API listening on http://${env.API_HOST}:${env.API_PORT}`);
}

start().catch((err) => {
  console.error("Fatal error starting SignalOps API:", err);
  process.exit(1);
});
