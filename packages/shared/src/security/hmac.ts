import crypto from "node:crypto";

/**
 * HMAC-SHA256 webhook signing and verification utilities.
 *
 * Why this matters in production:
 * - Prevents spoofed inbound webhooks from unauthorized actors pretending to be n8n.
 * - Uses `crypto.timingSafeEqual` to eliminate timing side-channel attacks.
 * - Includes an optional timestamp tolerance window (default 5 min) to prevent replay attacks.
 */

export const SIGNATURE_HEADER = "x-signalops-signature";
export const TIMESTAMP_HEADER = "x-signalops-timestamp";
export const IDEMPOTENCY_HEADER = "x-idempotency-key";

export function signWebhookPayload(
  rawBody: string,
  secret: string,
  timestampSeconds: number = Math.floor(Date.now() / 1000)
): { signature: string; timestamp: string } {
  const ts = String(timestampSeconds);
  const signedContent = `${ts}.${rawBody}`;
  const digest = crypto
    .createHmac("sha256", secret)
    .update(signedContent, "utf8")
    .digest("hex");

  return {
    signature: `sha256=${digest}`,
    timestamp: ts,
  };
}

export interface VerifyWebhookResult {
  valid: boolean;
  reason?: string;
}

export function verifyWebhookSignature(params: {
  rawBody: string;
  signatureHeader: string | undefined;
  timestampHeader: string | undefined;
  secret: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}): VerifyWebhookResult {
  const {
    rawBody,
    signatureHeader,
    timestampHeader,
    secret,
    toleranceSeconds = 300,
    nowSeconds = Math.floor(Date.now() / 1000),
  } = params;

  if (!signatureHeader || !timestampHeader) {
    return { valid: false, reason: "Missing signature or timestamp header" };
  }

  const parsedTs = Number(timestampHeader);
  if (!Number.isFinite(parsedTs)) {
    return { valid: false, reason: "Invalid timestamp header" };
  }

  if (Math.abs(nowSeconds - parsedTs) > toleranceSeconds) {
    return { valid: false, reason: "Webhook timestamp outside replay tolerance window" };
  }

  const { signature: expected } = signWebhookPayload(rawBody, secret, parsedTs);

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return { valid: false, reason: "Signature length mismatch" };
  }

  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false, reason: "Invalid HMAC signature" };
  }

  return { valid: true };
}
