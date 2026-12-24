import type { FastifyInstance } from "fastify";
import { env } from "../../config/env.js";
import { eventBus } from "../../infra/event-bus.js";

/**
 * Server-Sent Events (SSE) stream for live Command Center updates.
 * Uses `reply.hijack()` and explicit CORS headers on `reply.raw` because
 * flushing raw SSE frames bypasses Fastify's post-handler header hook.
 */
export async function registerStreamRoutes(app: FastifyInstance) {
  app.get("/api/v1/stream", async (request, reply) => {
    reply.hijack();

    const origin = request.headers.origin ?? env.CORS_ORIGIN;
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
    });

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
  });
}
