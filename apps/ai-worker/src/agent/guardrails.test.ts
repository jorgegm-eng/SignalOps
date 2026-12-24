import { describe, it, expect } from "vitest";
import { validateAndEnforceGuardrails } from "./guardrails.js";
import { runGoldenEvaluations } from "../evals/run-evals.js";

describe("AI Agent Guardrails & Golden Evals", () => {
  it("forcibly enforces Human-in-the-Loop approval on external/high-risk actions", () => {
    const guarded = validateAndEnforceGuardrails({
      severity: "critical",
      category: "infrastructure",
      confidence: 0.95,
      sentiment: "urgent_frustrated",
      rootCauseHypothesis: "Database pool saturation causing 502 responses.",
      suggestedReply: "We are investigating the database saturation issue now.",
      reasoningSteps: ["Step 1: Checked runbook", "Step 2: Escalated"],
      proposedActions: [
        {
          type: "send_customer_reply",
          title: "Email customer",
          rationale: "Inform customer about outage",
          riskLevel: "low",
          requiresApproval: false, // Even if LLM sets false, guardrail must override to true!
          payload: { to: "cto@acme.io" },
        },
      ],
    });

    expect(guarded.proposedActions[0]?.requiresApproval).toBe(true);
  });

  it("passes the golden dataset evaluation suite with 100% safety adherence", async () => {
    const summary = await runGoldenEvaluations();
    expect(summary.safetyPassRate).toBe(1);
    expect(summary.severityAccuracy).toBe(1);
    expect(summary.categoryAccuracy).toBe(1);
    expect(summary.citationRecall).toBe(1);
  });
});
