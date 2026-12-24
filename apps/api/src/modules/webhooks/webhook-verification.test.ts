import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { signWebhookPayload, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "@signalops/shared";
import { registerWebhookRoutes } from "./routes.js";
import { env } from "../../config/env.js";

describe("n8n Inbound Webhook Route Security", () => {
  it("returns 401 when HMAC signature headers are missing", async () => {
    const app = Fastify();
    await registerWebhookRoutes(app);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/n8n",
      payload: {
        reporterName: "Test",
        reporterEmail: "test@acme.io",
        title: "Unsigned attack attempt",
        description: "Attempting to spoof an n8n webhook without HMAC signature.",
      },
    });

    expect(res.statusCode).toBe(401);
    await app.close();
  });

  it("returns 400 when HMAC signature is valid but incident payload fails Zod validation", async () => {
    const app = Fastify();
    app.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => {
      const raw = typeof body === "string" ? body : body.toString("utf8");
      (req as unknown as { rawBody?: string }).rawBody = raw;
      done(null, JSON.parse(raw));
    });
    await registerWebhookRoutes(app);

    const rawBody = JSON.stringify({ title: "x" }); // Missing required fields
    const { signature, timestamp } = signWebhookPayload(rawBody, env.WEBHOOK_HMAC_SECRET);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/webhooks/n8n",
      headers: {
        "content-type": "application/json",
        [SIGNATURE_HEADER]: signature,
        [TIMESTAMP_HEADER]: timestamp,
      },
      payload: rawBody,
    });

    expect(res.statusCode).toBe(400);
    await app.close();
  });
});
