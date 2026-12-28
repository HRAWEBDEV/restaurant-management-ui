import { afterEach, describe, expect, test, vi } from "vitest";

import { createSseEventStream } from "../sse-connection";
import type { EventStreamStatus } from "../sse-connection";

const ORGANIZATION_ID = "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01";
const WORKSPACE_ID = "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01";

const TENANT_HEADERS = {
  organizationId: ORGANIZATION_ID,
  workspaceId: WORKSPACE_ID,
};

function sseFrame(frame: string): Uint8Array {
  return new TextEncoder().encode(frame);
}

/** A one-chunk response body streaming the given frames. */
function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(sseFrame(chunk));
      }
      controller.close();
    },
  });
}

function responseOf(
  status: number,
  body?: ReadableStream<Uint8Array>,
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    body: body ?? null,
  } as unknown as Response;
}

type StreamOptions = {
  fetchImpl?: ReturnType<typeof vi.fn>;
  initialSeq?: number | null;
};

function createStream({
  fetchImpl = vi.fn(),
  initialSeq,
}: StreamOptions = {}) {
  const statuses: EventStreamStatus[] = [];
  const events: unknown[] = [];

  const stream = createSseEventStream({
    baseUrl: "http://localhost:8080/api",
    path: "/v1/workspace/events",
    getTenantHeaders: () => TENANT_HEADERS,
    organizationIdHeader: "x-organization-id",
    workspaceIdHeader: "x-workspace-id",
    initialSeq: initialSeq ?? null,
    onEvent: (event) => events.push(event),
    onStatus: (status) => statuses.push(status),
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });

  return { stream, statuses, events };
}

async function flushMicrotasks(times = 5): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await Promise.resolve();
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createSseEventStream", () => {
  test("connects with the tenant headers and the connected marker opens the stream", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn().mockResolvedValue(
      responseOf(200, streamOf('data: {"connected":true,"cursor":null}\n\n')),
    );
    const { stream, statuses } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/workspace/events",
      expect.objectContaining({
        headers: {
          "x-organization-id": ORGANIZATION_ID,
          "x-workspace-id": WORKSPACE_ID,
        },
        credentials: "include",
      }),
    );
    // The fixture stream closes right after the marker, which schedules the
    // first retry synchronously.
    expect(statuses).toEqual(["connecting", "open", "retrying"]);
    expect(stream.getLastSeq()).toBeNull();

    stream.stop();
  });

  test("events are parsed and advance the cursor", async () => {
    vi.useFakeTimers();

    const event = {
      id: 42,
      type: "catalog.category.created",
      workspaceId: WORKSPACE_ID,
      occurredAt: "2026-12-28T10:00:00.000Z",
      payload: { categoryId: ORGANIZATION_ID },
    };
    const fetchImpl = vi.fn().mockResolvedValue(
      responseOf(
        200,
        streamOf(
          'data: {"connected":true,"cursor":null}\n\n',
          `event: catalog.category.created\ndata: ${JSON.stringify(event)}\nid: 42\n\n`,
        ),
      ),
    );
    const { stream, events } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(events).toEqual([event]);
    expect(stream.getLastSeq()).toBe(42);

    stream.stop();
  });

  test("reconnects with the since cursor after the stream ends", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        responseOf(
          200,
          streamOf(
            'data: {"connected":true,"cursor":null}\n\n',
            'event: order.created\ndata: {"id":7,"type":"order.created","workspaceId":"8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01","occurredAt":"2026-12-28T10:00:00.000Z","payload":{}}\nid: 7\n\n',
          ),
        ),
      )
      .mockResolvedValue(
        responseOf(
          200,
          streamOf('data: {"connected":true,"cursor":7}\n\n'),
        ),
      );
    const { stream } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    // The first stream ended (fixture closes) — the backoff reconnects.
    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      "http://localhost:8080/api/v1/workspace/events?since=7",
      expect.anything(),
    );

    stream.stop();
  });

  test("resumes from the initial seq on the first connect", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn().mockResolvedValue(
      responseOf(200, streamOf('data: {"connected":true,"cursor":9}\n\n')),
    );
    const { stream } = createStream({ fetchImpl, initialSeq: 9 });

    stream.start();
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/workspace/events?since=9",
      expect.anything(),
    );

    stream.stop();
  });

  test("an invalid payload is dropped but still consumes its seq", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn().mockResolvedValue(
      responseOf(
        200,
        streamOf(
          'data: {"connected":true,"cursor":null}\n\n',
          "event: catalog.item.created\ndata: {broken\nid: 12\n\n",
          'event: order.created\ndata: not-json\nid: 13\n\n',
        ),
      ),
    );
    const logWarn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { stream, events } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(events).toEqual([]);
    expect(stream.getLastSeq()).toBe(13);
    expect(logWarn).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "event_stream_message_invalid",
        eventType: "catalog.item.created",
      }),
    );

    // A later reconnect resumes after the last dropped seq.
    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenNthCalledWith(
      2,
      "http://localhost:8080/api/v1/workspace/events?since=13",
      expect.anything(),
    );

    stream.stop();
  });

  test("a failed attempt retries with exponential backoff", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn().mockResolvedValue(responseOf(401));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { stream, statuses } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(statuses).toEqual(["connecting", "retrying"]);

    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(2_000);
    await flushMicrotasks();
    expect(fetchImpl).toHaveBeenCalledTimes(3);

    stream.stop();
  });

  test("a successful connection resets the backoff", async () => {
    vi.useFakeTimers();

    // First attempt fails, second opens, third fails again — the third
    // retry must wait the base delay again, not the accumulated one.
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(responseOf(500))
      .mockResolvedValueOnce(
        responseOf(200, streamOf('data: {"connected":true}\n\n')),
      )
      .mockResolvedValue(responseOf(500));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { stream } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    // Stream 2 ends immediately (fixture closes) — next retry is 1s again.
    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();
    expect(fetchImpl).toHaveBeenCalledTimes(3);

    stream.stop();
  });

  test("a missing tenant never issues a request", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn();
    const statuses: EventStreamStatus[] = [];
    const stream = createSseEventStream({
      baseUrl: "http://localhost:8080/api",
      path: "/v1/workspace/events",
      getTenantHeaders: () => ({
        organizationId: null,
        workspaceId: null,
      }),
      organizationIdHeader: "x-organization-id",
      workspaceIdHeader: "x-workspace-id",
      onEvent: () => {},
      onStatus: (status) => statuses.push(status),
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    stream.start();
    await flushMicrotasks();

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(statuses).toEqual(["retrying"]);

    stream.stop();
  });

  test("stop aborts an in-flight connection and clears the retry timer", async () => {
    vi.useFakeTimers();

    let pendingResolve: ((response: Response) => void) | null = null;
    const fetchImpl = vi
      .fn()
      .mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            pendingResolve = resolve;
          }),
      );
    const { stream, statuses } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(fetchImpl).toHaveBeenCalledTimes(1);

    stream.stop();
    expect(statuses.at(-1)).toBe("idle");

    // The hanging fetch resolves after stop — no reconnect is scheduled.
    (pendingResolve as unknown as (response: Response) => void)(
      responseOf(200, streamOf('data: {"connected":true}\n\n')),
    );
    await flushMicrotasks();

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test("a network error is logged and retried", async () => {
    vi.useFakeTimers();

    const fetchImpl = vi.fn().mockRejectedValue(new Error("offline"));
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const { stream, statuses } = createStream({ fetchImpl });

    stream.start();
    await flushMicrotasks();

    expect(statuses).toEqual(["connecting", "retrying"]);
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "event_stream_connect_error",
        url: expect.stringContaining("/workspace/events"),
      }),
    );

    await vi.advanceTimersByTimeAsync(1_000);
    await flushMicrotasks();
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    stream.stop();
  });
});
