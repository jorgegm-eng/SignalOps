import type { FastifyInstance } from "fastify";
import { eventBus } from "../../infra/event-bus.js";

/**
 * Server-Sent Events (SSE) stream for live Command Center updates.
 * Sends a heartbeat every 20 seconds so proxies/load balancers keep the connection open.
 */
export async function registerStreamRoutes(app: FastifyInstance) {
  app.get("/api/v1/stream", async (request, reply) => {
    reply.raw.setHeader("Content-Type", "text/event-stream");
    reply.raw.setHeader("Cache-Control", "no-cache, no-transform");
    reply.raw.setHeader("Connection", "keep-alive");
    reply.raw.setHeader("X-Accel-Buffering", "no");

    reply.raw.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const unsubscribe = eventBus.subscribe((event) => {
      reply.raw.write(`event: signalops\ndata: ${JSON.stringify(event)}\n\n`);
    });

    const heartbeat = setInterval(() => {
      reply.raw.write(`: heartbeat\n\n`);
    }, 20_000);

    request.raw.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });

    return reply;
  });
}
