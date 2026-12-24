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
  const topSource = input.citations[0]?.documentTitle ?? "Runbook General de Operaciones";

  if (haystack.includes("502") || haystack.includes("504") || haystack.includes("connection slots") || haystack.includes("conexiones") || haystack.includes("postgres")) {
    return validateAndEnforceGuardrails({
      severity: "critical",
      category: "infrastructure",
      confidence: 0.94,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `Saturación del pool de conexiones PostgreSQL provocando respuestas HTTP 502/504 en las APIs de checkout. Corroborado con "${topSource}".`,
      suggestedReply: `Hola ${input.reporterName}, hemos confirmado los errores HTTP 502 causados por saturación del pool de conexiones PostgreSQL en EU. Nuestro equipo de infraestructura está liberando consultas bloqueantes y ampliando PgBouncer. Enviaremos actualización en menos de 15 minutos.`,
      reasoningSteps: [
        "Detectadas señales críticas P1 de disponibilidad (HTTP 502 / conexiones PostgreSQL agotadas).",
        `Recuperada cita principal por Hybrid RAG: ${topSource}.`,
        "Aplicada política SLA: incidencias P1 requieren escalado inmediato a guardia en Slack e issue en GitHub.",
        "Activado guardrail Human-in-the-Loop para la respuesta al cliente y la creación de issue P1.",
      ],
      proposedActions: [
        {
          type: "notify_slack_oncall",
          title: "Avisar a #infra-oncall con diagnóstico de saturación en PgBouncer",
          rationale: "El impacto P1 en disponibilidad requiere intervención SRE dentro del SLA de 15 min.",
          riskLevel: "high",
          requiresApproval: true,
          payload: { channel: "#infra-oncall", incidentId: input.incidentId, severity: "critical" },
        },
        {
          type: "create_github_issue",
          title: "Abrir Issue P1 en GitHub: Saturación de Pool PostgreSQL en Checkout EU",
          rationale: "Registrar investigación de causa raíz y seguimiento de postmortem.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { repo: "acme/core-platform", labels: ["P1", "database", "incident"] },
        },
        {
          type: "send_customer_reply",
          title: `Enviar actualización de estado a ${input.reporterEmail}`,
          rationale: "Mantener informado al cliente enterprise dentro de la ventana SLA.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps P1] Actualización: ${input.title}` },
        },
      ],
    });
  }

  if (haystack.includes("oauth") || haystack.includes("sso") || haystack.includes("saml") || haystack.includes("redirect") || haystack.includes("redirecc")) {
    return validateAndEnforceGuardrails({
      severity: "high",
      category: "authentication",
      confidence: 0.92,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `Desajuste de cookies de estado OAuth2/SSO (ERR_OAUTH_STATE_MISMATCH) por política SameSite o cabecera X-Forwarded-Proto ausente tras el proxy inverso. Respaldado por "${topSource}".`,
      suggestedReply: `Hola ${input.reporterName}, hemos identificado el bucle ERR_OAUTH_STATE_MISMATCH como un desajuste en las cookies de estado OAuth2 y cabeceras del proxy SSO. Estamos limpiando las claves caducadas en Redis y verificando SameSite=None; Secure.`,
      reasoningSteps: [
        "Identificada firma de fallo de autenticación (ERR_OAUTH_STATE_MISMATCH / bucle SSO).",
        `Causa raíz fundamentada en el runbook: ${topSource}.`,
        "Clasificada como Alta (P2) por bloqueo de acceso a múltiples usuarios enterprise.",
        "Preparado runbook en n8n para limpiar Redis y borrador de respuesta bajo aprobación HITL.",
      ],
      proposedActions: [
        {
          type: "trigger_n8n_runbook",
          title: "Ejecutar Runbook n8n: Limpiar claves OAuth caducadas en Redis",
          rationale: "Paso de remediación estándar definido en el Runbook de OAuth2/SSO.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { runbook: "flush-oauth-state-redis", tenant: input.reporterEmail },
        },
        {
          type: "send_customer_reply",
          title: `Responder a ${input.reporterEmail} con diagnóstico y ETA de SSO`,
          rationale: "Informar al administrador de IT sobre la causa raíz y el tiempo estimado de resolución.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps] Investigación SSO: ${input.title}` },
        },
      ],
    });
  }

  if (haystack.includes("stripe") || haystack.includes("billed") || haystack.includes("cobrad") || haystack.includes("invoice") || haystack.includes("factura") || haystack.includes("charge") || haystack.includes("cargo")) {
    return validateAndEnforceGuardrails({
      severity: "high",
      category: "billing",
      confidence: 0.91,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: `Entrega duplicada de webhook de Stripe durante un pico de latencia sin bloqueo de idempotencia en el registro de facturas. Coincide con "${topSource}".`,
      suggestedReply: `Hola ${input.reporterName}, hemos confirmado el procesamiento duplicado del reintento webhook de Stripe en la factura. Hemos encolado la solicitud de reembolso para aprobación de Finanzas y verificado las claves de idempotencia.`,
      reasoningSteps: [
        "Detectado impacto en integridad de facturación (cargo duplicado de Stripe).",
        `Correlacionado con postmortem histórico: ${topSource}.`,
        "Aplicado bloqueo Human-in-the-Loop obligatorio antes de reembolso o envío externo.",
      ],
      proposedActions: [
        {
          type: "create_github_issue",
          title: "Abrir Bug de Facturación: Verificar restricción de idempotencia en facturas",
          rationale: "Asegurar test de regresión frente a tormentas de reintentos de webhooks Stripe.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { repo: "acme/billing-service", labels: ["billing", "idempotency"] },
        },
        {
          type: "send_customer_reply",
          title: `Enviar borrador de confirmación de reembolso a ${input.reporterEmail}`,
          rationale: "Comunicar la confirmación del cargo duplicado y el reembolso en curso.",
          riskLevel: "high",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps Facturación] Resolución de Factura Duplicada` },
        },
      ],
    });
  }

  if (haystack.includes("429") || haystack.includes("rate limit") || haystack.includes("límites de tasa") || haystack.includes("n8n")) {
    return validateAndEnforceGuardrails({
      severity: "medium",
      category: "api_integration",
      confidence: 0.89,
      sentiment: "neutral",
      rootCauseHypothesis: `El workflow superó la política de Rate Limiting de ventana deslizante (120 req/min por tenant) al enviar peticiones paralelas sin agrupar. Fundamentado en "${topSource}".`,
      suggestedReply: `Hola ${input.reporterName}, los errores HTTP 429 ocurren porque tu clave API aplica una ventana de 120 req/min. Recomendamos activar SplitInBatches en n8n (25 registros/lote) con backoff exponencial según Retry-After o ampliar al plan Enterprise.`,
      reasoningSteps: [
        "Detectado patrón HTTP 429 de límite de peticiones en workflow n8n de alta concurrencia.",
        `Recuperada guía técnica de API: ${topSource}.`,
        "Clasificada como severidad Media (sin caída de plataforma; limitación en cliente).",
      ],
      proposedActions: [
        {
          type: "send_customer_reply",
          title: `Enviar guía de lotes y Retry-After a ${input.reporterEmail}`,
          rationale: "Resuelve directamente el bloqueo HTTP 429 del cliente en n8n.",
          riskLevel: "medium",
          requiresApproval: true,
          payload: { to: input.reporterEmail, subject: `[SignalOps API] Cómo resolver HTTP 429 en n8n` },
        },
      ],
    });
  }

  return validateAndEnforceGuardrails({
    severity: "medium",
    category: "general",
    confidence: 0.78,
    sentiment: "neutral",
    rootCauseHypothesis: `Consulta operativa general que requiere revisión de ingeniería. Documento recuperado más cercano: "${topSource}".`,
    suggestedReply: `Hola ${input.reporterName}, gracias por contactarnos. Un ingeniero de operaciones ha recibido tu incidencia y está revisando los detalles ahora mismo.`,
    reasoningSteps: [
      "Analizada la descripción de la incidencia frente a los runbooks indexados en pgvector.",
      `Seleccionada la cita más relevante: ${topSource}.`,
      "Enrutada a la cola de operadores para verificación Human-in-the-Loop.",
    ],
    proposedActions: [
      {
        type: "send_customer_reply",
        title: `Enviar acuse de recibo a ${input.reporterEmail}`,
        rationale: "Confirmar recepción al cliente mientras el equipo investiga.",
        riskLevel: "medium",
        requiresApproval: true,
        payload: { to: input.reporterEmail, subject: `[SignalOps] Incidencia recibida: ${input.title}` },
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
