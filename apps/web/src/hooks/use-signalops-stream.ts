"use client";

import { useEffect, useState } from "react";
import type { RealtimeEvent } from "@signalops/shared";
import { API_BASE_URL } from "@/lib/api-client";

export function useSignalOpsStream(onEvent?: (event: RealtimeEvent) => void) {
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState<RealtimeEvent[]>([]);

  useEffect(() => {
    const source = new EventSource(`${API_BASE_URL}/api/v1/stream`);

    source.onopen = () => {
      setConnected(true);
    };

    source.addEventListener("connected", () => {
      setConnected(true);
    });

    source.addEventListener("signalops", (msg) => {
      try {
        const parsed = JSON.parse((msg as MessageEvent).data) as RealtimeEvent;
        setEvents((prev) => [parsed, ...prev].slice(0, 25));
        onEvent?.(parsed);
      } catch {
        // Ignore malformed SSE frames
      }
    });

    source.onerror = () => {
      setConnected(false);
    };

    return () => {
      source.close();
      setConnected(false);
    };
  }, [onEvent]);

  return { connected, events };
}
