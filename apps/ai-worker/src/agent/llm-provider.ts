import type { AgentTriageResult, RagCitation } from "@signalops/shared";
import { workerEnv } from "../config/env.js";
import { validateAndEnforceGuardrails } from "./guardrails.js";

export interface TriagePromptInput {
  incidentId: string;
  title: string;
  description: string;
  channel: string;
  reporterName: string;
  reporterEmail: string;
  citations: RagCitation[];
}

export interface TriageExecutionResult {
  triage: AgentTriageResult;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
}

function buildSystemPrompt(citations: RagCitation[]): string {
  const kbContext =
    citations.length > 0
      ? citations
          .map(
            (c, i) =>
              `[Source ${i + 1}] ${c.documentTitle} (score=${c.score}): ${c.excerpt}`
          )
          .join("\n\n")
      : "No internal runbook matches found.";

  return `You are SignalOps AI Triage Engineer. Analyze the incoming operational incident using the retrieved internal runbooks and return ONLY valid JSON matching this schema:
{
  "severity": "critical" | "high" | "medium" | "low",
  "category": "infrastructure" | "authentication" | "billing" | "api_integration" | "data_pipeline" | "security" | "general",
  "confidence": number (0..1),
  "sentiment": "urgent_frustrated" | "neutral" | "positive",
  "rootCauseHypothesis": string,
  "suggestedReply": string,
  "reasoningSteps": string[],
  "proposedActions": [
    {
      "type": "send_customer_reply" | "create_github_issue" | "notify_slack_oncall" | "trigger_n8n_runbook" | "escalate_pagerduty",
      "title": string,
      "rationale": string,
      "riskLevel": "low" | "medium" | "high",
      "requiresApproval": boolean,
      "payload": object
    }
  ]
}

Retrieved Runbooks (Hybrid RAG):
${kbContext}`;
}

/**
 * Deterministic Demo AI Engine:
 * Produces grounded, realistic structured triage outputs using the incident text
 * and retrieved Hybrid RAG citations — allowing zero-cost local demos & CI evals.
 */
function runDemoTriage(input: TriagePromptInput): AgentTriageResult {
  const haystack = `${input.title} ${input.description}`.toLowerCase();
  const topSource = input.citations[0]?.documentTitle ?? "General Operations Runbook";

  if (haystack.includes("502") || haystack.includes("504") || haystack.includes("connection slots") || haystack.includes("postgres")) {
    return validateAndEnforceGuardrails({
      severity: "critical",
      category: "infrastructure",
      confidence: 0.94,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `PostgreSQL connection pool saturation causing upstream HTTP 502/504 responses on checkout APIs. Strongly corroborated by "${topSource}".`,
      suggestedReply: `Hi ${input.reporterName}, we have confirmed elevated HTTP 502 errors tied to database connection pool saturation in EU. Our infrastructure team is terminating blocking queries and expanding PgBouncer pool capacity. We will share an update within 15 minutes.`,
      reasoningSteps: [
        "Detected P1 production availability keywords (HTTP 502 / PostgreSQL connection slots).",
        `Retrieved top Hybrid RAG match: ${topSource}.`,
        "Matched SLA policy: P1 availability incidents require immediate On-Call escalation + GitHub tracking issue.",
        "Applied Human-in-the-Loop guardrail to customer reply and P1 issue creation.",
      ],
      proposedActions: [
        {
          type: "notify_slack_oncall",
          title: "Page #infra-oncall with PgBouncer saturation diagnostics",
          rationale: "P1 availability impact requires immediate SRE intervention within 15m SLA.",
          riskLevel: "high",
          requiresApproval: true,
          payload: { channel: "#infra-oncall", incidentId: input.incidentId, severity: "critical" },
        },
        {
          type: "create_github_issue",
          title: "Open P1 GitHub Issue: EU Checkout Postgres Pool Exhaustion",
          rationale: "Track root-cause investigation and postmortem action items.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { repo: "acme/core-platform", labels: ["P1", "database", "incident"] },
        },
        {
          type: "send_customer_reply",
          title: `Send status update to ${input.reporterEmail}`,
          rationale: "Keep enterprise stakeholder informed within SLA acknowledgment window.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps P1] Update: ${input.title}` },
        },
      ],
    });
  }

  if (haystack.includes("oauth") || haystack.includes("sso") || haystack.includes("saml") || haystack.includes("redirect")) {
    return validateAndEnforceGuardrails({
      severity: "high",
      category: "authentication",
      confidence: 0.92,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `OAuth2/SSO state cookie mismatch (ERR_OAUTH_STATE_MISMATCH) likely caused by SameSite cookie policy or missing X-Forwarded-Proto header behind reverse proxy. Grounded in "${topSource}".`,
      suggestedReply: `Hi ${input.reporterName}, we identified the ERR_OAUTH_STATE_MISMATCH loop as an OAuth state cookie / proxy header mismatch on the SSO gateway. Our auth team is flushing stale Redis state keys and verifying SameSite=None; Secure headers now.`,
      reasoningSteps: [
        "Identified authentication failure signature (ERR_OAUTH_STATE_MISMATCH / SSO redirect loop).",
        `Grounded root cause against runbook: ${topSource}.`,
        "Classified as High (P2) due to multi-user enterprise login blockage.",
        "Drafted n8n Redis flush runbook + customer response under HITL approval.",
      ],
      proposedActions: [
        {
          type: "trigger_n8n_runbook",
          title: "Run n8n Runbook: Flush stale OAuth Redis state keys",
          rationale: "Standard remediation step from OAuth2/SSO Runbook.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { runbook: "flush-oauth-state-redis", tenant: input.reporterEmail },
        },
        {
          type: "send_customer_reply",
          title: `Reply to ${input.reporterEmail} with SSO remediation ETA`,
          rationale: "Provide transparent root cause and ETA to IT administrator.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps] SSO Investigation: ${input.title}` },
        },
      ],
    });
  }

  if (haystack.includes("stripe") || haystack.includes("billed") || haystack.includes("invoice") || haystack.includes("charge")) {
    return validateAndEnforceGuardrails({
      severity: "high",
      category: "billing",
      confidence: 0.91,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `Duplicate Stripe webhook delivery during latency spike without idempotency lock on invoice ledger. Matches historical incident "${topSource}".`,
      suggestedReply: `Hi ${input.reporterName}, we confirmed duplicate processing on the Stripe webhook retry for your invoice. We have queued a refund request for Finance approval and verified idempotency locks to prevent recurrence.`,
      reasoningSteps: [
        "Detected billing integrity impact (duplicate Stripe invoice charge).",
        `Correlated with historical postmortem: ${topSource}.`,
        "Enforced strict Human-in-the-Loop gate before external refund or customer communication.",
      ],
      proposedActions: [
        {
          type: "create_github_issue",
          title: "Open Billing Bug: Verify idempotency constraint on invoice ledger",
          rationale: "Ensure regression test covers Stripe webhook retry storm.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { repo: "acme/billing-service", labels: ["billing", "idempotency"] },
        },
        {
          type: "send_customer_reply",
          title: `Send refund confirmation draft to ${input.reporterEmail}`,
          rationale: "Communicate confirmed duplicate charge and pending refund.",
          riskLevel: "high",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps Billing] Duplicate Invoice Resolution` },
        },
      ],
    });
  }

  if (haystack.includes("429") || haystack.includes("rate limit") || haystack.includes("n8n")) {
    return validateAndEnforceGuardrails({
      severity: "medium",
      category: "api_integration",
      confidence: 0.89,
      sentiment: "neutral",
      rootCauseHypothesis: `Client workflow exceeded tenant sliding-window rate limit (120 req/min) by dispatching parallel unbatched requests. Grounded in "${topSource}".`,
      suggestedReply: `Hi ${input.reporterName}, the HTTP 429 responses occur because your tenant API key enforces a 120 req/min sliding window. We recommend enabling n8n SplitInBatches (25 records/batch) with exponential backoff on Retry-After, or upgrading to the Enterprise burst tier.`,
      reasoningSteps: [
        "Matched HTTP 429 rate-limit pattern on high-concurrency n8n workflow.",
        `Retrieved API Integration Guide: ${topSource}.`,
        "Classified as Medium severity (no platform outage; client-side throttling).",
      ],
      proposedActions: [
        {
          type: "send_customer_reply",
          title: `Send batching & Retry-After guide to ${input.reporterEmail}`,
          rationale: "Directly resolves customer's n8n 429 throttling issue.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps API] Resolving HTTP 429 in n8n` },
        },
      ],
    });
  }

  return validateAndEnforceGuardrails({
    severity: "medium",
    category: "general",
    confidence: 0.78,
    sentiment: "neutral",
    rootCauseHypothesis: `General operational inquiry requiring engineer review. Closest retrieved document: "${topSource}".`,
    suggestedReply: `Hi ${input.reporterName}, thank you for reaching out. An operations engineer has received your ticket and is reviewing the details now.`,
    reasoningSteps: [
      "Analyzed incident description against indexed runbooks.",
      `Selected closest available citation: ${topSource}.`,
      "Routed to operator queue for Human-in-the-Loop verification.",
    ],
    proposedActions: [
      {
        type: "send_customer_reply",
        title: `Send acknowledgment reply to ${input.reporterEmail}`,
        rationale: "Confirm receipt while engineer investigates.",
        riskLevel: "medium",
        requiresApproval: true,
        payload: { to: input.reporterEmail, subject: `[SignalOps] Received: ${input.title}` },
      },
    ],
  });
}

async function runGeminiTriage(input: TriagePromptInput): Promise<TriageExecutionResult> {
  const started = Date.now();
  const apiKey = workerEnv.GEMINI_API_KEY;
  if (!apiKey) {
    return executeTriageWithDemoFallback(input);
  }

  const systemPrompt = buildSystemPrompt(input.citations);
  const userPrompt = `Incident Title: ${input.title}\nChannel: ${input.channel}\nReporter: ${input.reporterName} <${input.reporterEmail}>\nDescription:\n${input.description}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${workerEnv.GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.15,
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error: HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty Gemini response");

  const triage = validateAndEnforceGuardrails(JSON.parse(text));
  const promptTokens = data.usageMetadata?.promptTokenCount ?? 450;
  const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 320;
  const estimatedCostUsd = Number(
    ((promptTokens * 0.00000015) + (completionTokens * 0.0000006)).toFixed(6)
  );

  return {
    triage,
    provider: "gemini",
    model: workerEnv.GEMINI_MODEL,
    promptTokens,
    completionTokens,
    estimatedCostUsd,
    latencyMs: Date.now() - started,
  };
}

function executeTriageWithDemoFallback(input: TriagePromptInput): TriageExecutionResult {
  const started = Date.now();
  const triage = runDemoTriage(input);
  const promptTokens = 380 + input.citations.length * 95;
  const completionTokens = 290;
  return {
    triage,
    provider: "demo-engine",
    model: "signalops-deterministic-v1",
    promptTokens,
    completionTokens,
    estimatedCostUsd: 0,
    latencyMs: Math.max(45, Date.now() - started + 180),
  };
}

export async function runAgentTriage(
  input: TriagePromptInput
): Promise<TriageExecutionResult> {
  if (workerEnv.AI_PROVIDER === "gemini" && workerEnv.GEMINI_API_KEY) {
    try {
      return await runGeminiTriage(input);
    } catch (err) {
      console.warn("[ai-agent] Gemini call failed, falling back to demo engine:", err);
      return executeTriageWithDemoFallback(input);
    }
  }

  return executeTriageWithDemoFallback(input);
}
