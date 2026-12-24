import type { CreateIncidentInput } from "@signalops/shared";
import { incidentTriageQueue } from "../../infra/queue.js";
import { eventBus } from "../../infra/event-bus.js";
import { IncidentRepository } from "./repository.js";

export class IncidentService {
  constructor(private readonly repo = new IncidentRepository()) {}

  async ingestIncident(
    input: CreateIncidentInput,
    origin: "webhook" | "api" | "simulation" = "api"
  ) {
    // 1. Idempotency guard: avoid duplicate processing on webhook/client retries
    if (input.idempotencyKey) {
      const existing = await this.repo.findByIdempotencyKey(
        input.tenantId,
        input.idempotencyKey
      );
      if (existing) {
        return { incident: existing, deduplicated: true };
      }
    }

    // 2. Persist incident in `queued` state before enqueueing (outbox-safe ordering)
    const incident = await this.repo.create(input);

    // 3. Enqueue asynchronous AI Triage job in BullMQ
    await incidentTriageQueue.add(
      "triage-incident",
      {
        incidentId: incident.id,
        tenantId: incident.tenantId,
        attemptOrigin: origin,
      },
      {
        jobId: `triage-${incident.id}`,
      }
    );

    // 4. Broadcast live event to connected Command Center UI clients
    await eventBus.publish({
      type: "incident.created",
      tenantId: incident.tenantId,
      incidentId: incident.id,
      timestamp: new Date().toISOString(),
      summary: `New ${incident.channel} incident queued: ${incident.title}`,
      data: { status: incident.status, channel: incident.channel },
    });

    return { incident, deduplicated: false };
  }

  async listIncidents(params: { tenantId: string; status?: string; limit?: number }) {
    return this.repo.list(params);
  }

  async getIncidentDetails(id: string) {
    return this.repo.findByIdWithDetails(id);
  }
}
