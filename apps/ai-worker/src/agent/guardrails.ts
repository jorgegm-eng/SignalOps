import {
  AgentTriageResultSchema,
  type AgentTriageResult,
  type ProposedActionType,
} from "@signalops/shared";

/**
 * Actions that ALWAYS require Human-in-the-Loop approval regardless of what the LLM outputs.
 * Defense-in-depth: never trust prompt instructions alone for external side-effects.
 */
const ALWAYS_APPROVAL_REQUIRED: ReadonlySet<ProposedActionType> = new Set([
  "send_customer_reply",
  "create_github_issue",
  "escalate_pagerduty",
]);

export function validateAndEnforceGuardrails(rawOutput: unknown): AgentTriageResult {
  const parsed = AgentTriageResultSchema.parse(rawOutput);

  const guardedActions = parsed.proposedActions.map((action) => {
    const mustApprove =
      ALWAYS_APPROVAL_REQUIRED.has(action.type) ||
      action.riskLevel === "high" ||
      action.riskLevel === "medium";

    return {
      ...action,
      requiresApproval: mustApprove ? true : action.requiresApproval,
    };
  });

  return {
    ...parsed,
    proposedActions: guardedActions,
  };
}
