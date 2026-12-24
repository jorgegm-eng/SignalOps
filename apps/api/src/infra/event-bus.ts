import { EventEmitter } from "node:events";
import { Redis } from "ioredis";
import { PUBSUB_CHANNELS, type RealtimeEvent } from "@signalops/shared";
import { env } from "../config/env.js";

/**
 * Dual-layer Realtime Event Bus:
 * - Publishes events to Redis Pub/Sub so `apps/ai-worker` and horizontally scaled
 *   API replicas broadcast seamlessly to all connected SSE clients.
 * - Falls back gracefully to local EventEmitter when Redis is momentarily unavailable.
 */
class RealtimeEventBus {
  private readonly emitter = new EventEmitter();
  private readonly pub: Redis;
  private readonly sub: Redis;
  private subscribed = false;

  constructor() {
    this.emitter.setMaxListeners(200);
    this.pub = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
    this.sub = new Redis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });

    this.pub.on("error", () => undefined);
    this.sub.on("error", () => undefined);
  }

  async start(): Promise<void> {
    if (this.subscribed) return;
    try {
      await this.sub.connect();
      await this.sub.subscribe(PUBSUB_CHANNELS.REALTIME_EVENTS);
      this.sub.on("message", (_channel, raw) => {
        try {
          const event = JSON.parse(raw) as RealtimeEvent;
          this.emitter.emit("event", event);
        } catch {
          // Ignore malformed pub/sub messages
        }
      });
      this.subscribed = true;
    } catch {
      console.warn("[event-bus] Redis Pub/Sub unavailable; using local emitter fallback.");
    }
  }

  async publish(event: RealtimeEvent): Promise<void> {
    try {
      if (this.pub.status !== "ready") {
        await this.pub.connect();
      }
      await this.pub.publish(PUBSUB_CHANNELS.REALTIME_EVENTS, JSON.stringify(event));
    } catch {
      this.emitter.emit("event", event);
    }
  }

  subscribe(listener: (event: RealtimeEvent) => void): () => void {
    this.emitter.on("event", listener);
    return () => {
      this.emitter.off("event", listener);
    };
  }

  async close(): Promise<void> {
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

export const eventBus = new RealtimeEventBus();
