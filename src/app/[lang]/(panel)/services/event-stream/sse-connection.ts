import { logError, logWarn } from "@/utils/logger";

import {
  parseDomainEventEnvelope,
  type DomainEventEnvelope,
} from "./domain-event";

/**
 * Connection states surfaced through the context: `idle` (no stream — no
 * active workspace or stopped), `connecting` (request in flight or backlog
 * replaying), `open` (the server's connected marker arrived) and `retrying`
 * (a failed attempt waiting on the backoff timer).
 */
type EventStreamStatus = "idle" | "connecting" | "open" | "retrying";

type ActiveTenantHeaders = {
  organizationId: string | null;
  workspaceId: string | null;
};

type SseEventStreamOptions = {
  /** API origin + mount point, e.g. `http://localhost:8080/api`. */
  baseUrl: string;
  /** The events route, e.g. `/v1/workspace/events`. */
  path: string;
  /** Tenant headers are read at every (re)connect from the holder. */
  getTenantHeaders: () => ActiveTenantHeaders;
  organizationIdHeader: string;
  workspaceIdHeader: string;
  /** Cursor the first connection resumes from; `null` starts live-only. */
  initialSeq?: number | null;
  onEvent: (event: DomainEventEnvelope) => void;
  onStatus: (status: EventStreamStatus) => void;
  /** Injectable for tests; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
};

type SseEventStream = {
  start: () => void;
  stop: () => void;
  getLastSeq: () => number | null;
};

const RETRY_BASE_DELAY_MS = 1_000;
const RETRY_MAX_DELAY_MS = 30_000;

/**
 * A fetch-based SSE connection to the engine's workspace event stream.
 * Native `EventSource` cannot send the session cookie or the tenant
 * headers, so the stream is consumed as a `fetch` body and parsed by hand —
 * the engine emits standard frames (`event:`/`data:`/`id:` lines, `:`-prefixed
 * keep-alive comments) plus a `data: {"connected":true}` marker with no
 * event field, which is what flips the status to `open` and resets the retry
 * backoff.
 *
 * Every message's `id` (the event seq) advances the cursor; a reconnect
 * always passes `since=<lastSeq>` so the server replays what was missed. A
 * malformed payload is dropped (its seq is still consumed) instead of
 * poisoning the stream. Failures reconnect with capped exponential backoff —
 * including 401/403, so a stream opened before sign-in heals by itself once
 * the session is back.
 */
function createSseEventStream(options: SseEventStreamOptions): SseEventStream {
  const {
    baseUrl,
    path,
    getTenantHeaders,
    organizationIdHeader,
    workspaceIdHeader,
    initialSeq = null,
    onEvent,
    onStatus,
    fetchImpl = fetch,
  } = options;

  let stopped = true;
  let attempt = 0;
  let lastSeq: number | null = initialSeq;
  let abortController: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  function setStatus(status: EventStreamStatus): void {
    onStatus(status);
  }

  function scheduleReconnect(): void {
    if (stopped) return;

    const delay = Math.min(
      RETRY_BASE_DELAY_MS * 2 ** attempt,
      RETRY_MAX_DELAY_MS,
    );
    attempt += 1;
    setStatus("retrying");
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void run();
    }, delay);
  }

  function consumeBlock(block: string): void {
    if (stopped) return;

    let id: number | null = null;
    let eventName: string | null = null;
    const dataLines: string[] = [];

    for (const line of block.split("\n")) {
      // Empty lines terminate a frame inside the buffer slice; comments
      // (the engine's `: keep-alive`) carry no state.
      if (line === "" || line.startsWith(":")) continue;

      const colonIndex = line.indexOf(":");
      const field = colonIndex === -1 ? line : line.slice(0, colonIndex);
      let value = colonIndex === -1 ? "" : line.slice(colonIndex + 1);
      if (value.startsWith(" ")) value = value.slice(1);

      if (field === "id") {
        const seq = Number(value);
        if (Number.isInteger(seq) && seq >= 0) id = seq;
      } else if (field === "event") {
        eventName = value;
      } else if (field === "data") {
        dataLines.push(value);
      }
    }

    // No event field: the engine's connected marker.
    if (eventName === null) {
      attempt = 0;
      setStatus("open");
      return;
    }

    const event = parseDomainEventEnvelope(dataLines.join("\n"));

    if (!event) {
      logWarn("event_stream_message_invalid", { eventType: eventName });
      if (id !== null) lastSeq = id;
      return;
    }

    if (id !== null) lastSeq = id;
    onEvent(event);
  }

  async function consume(body: ReadableStream<Uint8Array>): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    // \r is stripped wholesale: the engine writes \n frames, and a payload's
    // JSON never contains a raw \r (JSON.stringify escapes it as \\r).
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true }).replaceAll("\r", "");

        let separatorIndex = buffer.indexOf("\n\n");
        while (separatorIndex !== -1) {
          const block = buffer.slice(0, separatorIndex);
          buffer = buffer.slice(separatorIndex + 2);
          consumeBlock(block);
          separatorIndex = buffer.indexOf("\n\n");
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  async function run(): Promise<void> {
    if (stopped) return;

    const { organizationId, workspaceId } = getTenantHeaders();

    // The stream is workspace-scoped and both headers are required; without
    // a tenant there is nothing to connect to — wait for the provider to
    // restart with one (or for a reconnect attempt after it appears).
    if (!organizationId || !workspaceId) {
      scheduleReconnect();
      return;
    }

    const query = lastSeq !== null ? `?since=${lastSeq}` : "";
    const url = `${baseUrl}${path}${query}`;
    abortController = new AbortController();
    setStatus("connecting");

    try {
      const response = await fetchImpl(url, {
        headers: {
          [organizationIdHeader]: organizationId,
          [workspaceIdHeader]: workspaceId,
        },
        credentials: "include",
        cache: "no-store",
        signal: abortController.signal,
      });

      // stop() may have fired while the request was in flight (e.g. a
      // hanging proxy response resolving after the provider unmounted) —
      // never consume or emit for a dead stream.
      if (stopped) return;

      if (!response.ok || !response.body) {
        logWarn("event_stream_connect_failed", {
          url,
          status: response.status,
        });
        scheduleReconnect();
        return;
      }

      await consume(response.body);

      if (stopped) return;

      logWarn("event_stream_closed", { url });
      scheduleReconnect();
    } catch (error) {
      if (stopped) return;

      logError("event_stream_connect_error", { url, error });
      scheduleReconnect();
    } finally {
      abortController = null;
    }
  }

  function start(): void {
    if (!stopped) return;

    stopped = false;
    void run();
  }

  function stop(): void {
    if (stopped) return;

    stopped = true;

    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }

    abortController?.abort();
    abortController = null;
    setStatus("idle");
  }

  return { start, stop, getLastSeq: () => lastSeq };
}

export type { ActiveTenantHeaders, EventStreamStatus, SseEventStream };
export { createSseEventStream };
