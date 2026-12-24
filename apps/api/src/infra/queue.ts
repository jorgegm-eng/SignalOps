import { Queue } from "bullmq";
import { Redis } from "ioredis";
import {
  QUEUE_NAMES,
  type IncidentTriageJobData,
  type ActionDispatchJobData,
} from "@signalops/shared";
import { env } from "../config/env.js";

/**
 * BullMQ requires `maxRetriesPerRequest: null` on the Redis connection.
 * We also attach error handlers so transient Redis restarts never crash the API process.
 */
export const redisConnection = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
});

redisConnection.on("error", (err) => {
  console.warn("[redis] connection warning:", err.message);
});

export const incidentTriageQueue = new Queue<IncidentTriageJobData>(
  QUEUE_NAMES.INCIDENT_TRIAGE,
  {
    connection: redisConnection as never,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1500 },
      removeOnComplete: 200,
      removeOnFail: 500,
    },
  }
);

export const actionDispatchQueue = new Queue<ActionDispatchJobData>(
  QUEUE_NAMES.ACTION_DISPATCH,
  {
    connection: redisConnection as never,
    defaultJobOptions: {
      attempts: 4,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 200,
      removeOnFail: 500,
    },
  }
);
