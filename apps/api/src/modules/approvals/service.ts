import type { ApprovalDecisionInput } from "@signalops/shared";
import { actionDispatchQueue } from "../../infra/queue.js";
import { eventBus } from "../../infra/event-bus.js";
import { ApprovalRepository } from "./repository.js";

export class ApprovalService {
  constructor(private readonly repo = new ApprovalRepository()) {}

  async listApprovals(params: { tenantId: string; status?: string }) {
    return this.repo.list(params);
  }

  async decideApproval(id: string, input: ApprovalDecisionInput) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return { error: "Approval not found", statusCode: 404 as const };
    }
    if (existing.status !== "pending") {
      return {
        error: `Approval already decided (${existing.status})`,
        statusCode: 409 as const,
      };
    }

    const updated = await this.repo.recordDecision({
      id,
      status: input.decision,
      reviewerName: input.reviewerName,
      reviewerNote: input.reviewerNote,
    });

    if (!updated) {
      return { error: "Failed to persist approval decision", statusCode: 500 as const };
    }

    if (input.decision === "approved") {
      await actionDispatchQueue.add(
        "dispatch-n8n-action",
        {
          approvalId: updated.id,
          incidentId: updated.incidentId,
          tenantId: updated.tenantId,
        },
        { jobId: `dispatch-${updated.id}` }
      );
    } else {
      await this.repo.markIncidentResolvedIfNoPending(updated.incidentId);
    }

    await eventBus.publish({
      type: "approval.updated",
      tenantId: updated.tenantId,
      incidentId: updated.incidentId,
      timestamp: new Date().toISOString(),
      summary: `Action "${updated.title}" ${input.decision} by ${input.reviewerName}`,
      data: { approvalId: updated.id, decision: input.decision },
    });

    return { approval: updated, statusCode: 200 as const };
  }
}
