import { describe, it, expect } from "vitest";
import { signWebhookPayload, verifyWebhookSignature } from "./hmac.js";

describe("HMAC-SHA256 Webhook Security", () => {
  const secret = "super_secret_test_key_12345";
  const body = JSON.stringify({ title: "Production 502 spike", tenantId: "tenant_acme" });

  it("verifies a validly signed payload within replay tolerance", () => {
    const now = 1_700_000_000;
    const { signature, timestamp } = signWebhookPayload(body, secret, now);
    const result = verifyWebhookSignature({
      rawBody: body,
      signatureHeader: signature,
      timestampHeader: timestamp,
      secret,
      nowSeconds: now + 30,
    });
    expect(result.valid).toBe(true);
  });

  it("rejects tampered bodies", () => {
    const now = 1_700_000_000;
    const { signature, timestamp } = signWebhookPayload(body, secret, now);
    const result = verifyWebhookSignature({
      rawBody: body.replace("502", "200"),
      signatureHeader: signature,
      timestampHeader: timestamp,
      secret,
      nowSeconds: now + 5,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("Invalid HMAC");
  });

  it("rejects replayed webhooks outside tolerance window", () => {
    const now = 1_700_000_000;
    const { signature, timestamp } = signWebhookPayload(body, secret, now - 600);
    const result = verifyWebhookSignature({
      rawBody: body,
      signatureHeader: signature,
      timestampHeader: timestamp,
      secret,
      toleranceSeconds: 300,
      nowSeconds: now,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("replay");
  });
});
