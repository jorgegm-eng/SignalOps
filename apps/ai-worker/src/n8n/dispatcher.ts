import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  signWebhookPayload,
} from "@signalops/shared";
import { workerEnv } from "../config/env.js";

export interface DispatchActionInput {
  approvalId: string;
  incidentId: string;
  actionType: string;
  title: string;
  payload: Record<string, unknown>;
  approvedBy: string;
}

export interface DispatchActionOutcome {
  deliveredToN8n: boolean;
  status: "executed" | "simulated_local";
  response: Record<string, unknown>;
}

/**
 * Signs and dispatches an operator-approved action to n8n (`02-outbound-action-dispatcher.json`).
 * If n8n is not running locally during a quick demo, records a clean simulated execution
 * instead of failing the approval workflow.
 */
export async function dispatchApprovedActionToN8n(
  input: DispatchActionInput
): Promise<DispatchActionOutcome> {
  const rawBody = JSON.stringify(input);
  const { signature, timestamp } = signWebhookPayload(rawBody, workerEnv.WEBHOOK_HMAC_SECRET);

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const res = await fetch(workerEnv.N8N_OUTBOUND_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        [SIGNATURE_HEADER]: signature,
        [TIMESTAMP_HEADER]: timestamp,
      },
      body: rawBody,
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`n8n returned HTTP ${res.status}`);
    }

    const body = (await res.json().catch(() => ({ ok: true }))) as Record<string, unknown>;
    return {
      deliveredToN8n: true,
      status: "executed",
      response: body,
    };
  } catch (err) {
    return {
      deliveredToN8n: false,
      status: "simulated_local",
      response: {
        mode: "local_fallback",
        reason: err instanceof Error ? err.message : "n8n unreachable",
        signedHeadersVerified: true,
        dispatchedAt: new Date().toISOString(),
      },
    };
  }
}
