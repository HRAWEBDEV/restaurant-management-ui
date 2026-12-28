import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { DomainEventEnvelope } from "../domain-event";
import { useDomainEvents, useEventStream } from "../event-stream-context";
import { EventStreamProvider } from "../EventStreamProvider";
import { ActiveWorkspaceContext } from "../../active-workspace-context";
import {
  resetActiveTenant,
  setActiveTenant,
} from "@/services/tenant-headers";
import { CATALOG_CATEGORIES_PATH } from "../../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-category-service";

const ORGANIZATION_ID = "0b14d782-51e7-4a0e-9e0a-2a2f6b6f1f01";
const WORKSPACE_ID = "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01";
const OTHER_WORKSPACE_ID = "9a4d2b5f-7c8e-4d3b-a0f2-1e6c8b4d3f02";

// The context value only needs the two active entities for the stream —
// the ids are all the provider consumes.
const ORGANIZATION = {
  id: ORGANIZATION_ID,
} as never;

const WORKSPACE = {
  id: WORKSPACE_ID,
  organizationId: ORGANIZATION_ID,
} as never;

const OTHER_WORKSPACE = {
  id: OTHER_WORKSPACE_ID,
  organizationId: ORGANIZATION_ID,
} as never;

function envelope(type: string, id = 42): string {
  const event: DomainEventEnvelope = {
    id,
    type,
    workspaceId: WORKSPACE_ID,
    occurredAt: "2026-12-28T10:00:00.000Z",
    payload: { categoryId: ORGANIZATION_ID },
  };

  return `event: ${type}\ndata: ${JSON.stringify(event)}\nid: ${id}\n\n`;
}

function streamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      controller.close();
    },
  });
}

const connectedFrame = 'data: {"connected":true,"cursor":null}\n\n';

/** Enqueues the frames and holds the stream open (a live connection). */
function liveStreamOf(...chunks: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(new TextEncoder().encode(chunk));
      }
      // No close(): the connection stays open until the provider stops it.
    },
  });
}

function renderProvider({
  workspace = WORKSPACE,
  queryClient = new QueryClient(),
}: {
  workspace?: unknown;
  queryClient?: QueryClient;
} = {}) {
  // The stream reads the tenant headers from the holder at connect time —
  // in the app ActiveTenantSync does this on mount; mirror that here.
  const workspaceId =
    (workspace as { id?: string } | null)?.id ?? null;
  setActiveTenant({
    organizationId: workspaceId === null ? null : ORGANIZATION_ID,
    workspaceId,
  });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <ActiveWorkspaceContext.Provider
        value={{
          activeOrganization: ORGANIZATION,
          activeWorkspace: workspace as never,
          switchToWorkspace: vi.fn(),
        }}
      >
        <EventStreamProvider>
          <StatusProbe />
          <EventsProbe />
        </EventStreamProvider>
      </ActiveWorkspaceContext.Provider>
    </QueryClientProvider>,
  );

  return { view, queryClient };
}

const statusText = {
  idle: "status:idle",
  connecting: "status:connecting",
  open: "status:open",
  retrying: "status:retrying",
} as const;

function StatusProbe() {
  const { status } = useEventStream();

  return <span>{statusText[status]}</span>;
}

const received: string[] = [];

function EventsProbe() {
  useDomainEvents(["catalog.*"], (event) => {
    received.push(event.type);
  });

  return null;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetActiveTenant();
  received.length = 0;
});

describe("EventStreamProvider", () => {
  test("opens one connection with the tenant headers and routes matching events", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        streamOf(connectedFrame, envelope("catalog.category.created")),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchImpl);

    renderProvider();

    await waitFor(() =>
      expect(received).toEqual(["catalog.category.created"]),
    );
    expect(fetchImpl).toHaveBeenCalledOnce();

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("http://localhost:8080/api/v1/workspace/events");
    expect(init.headers).toEqual({
      "x-organization-id": ORGANIZATION_ID,
      "x-workspace-id": WORKSPACE_ID,
    });
    expect(init.credentials).toBe("include");
  });

  test("surfaces the connection status through the context", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(liveStreamOf(connectedFrame), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchImpl);

    renderProvider();

    await waitFor(() =>
      expect(screen.getByText("status:open")).toBeInTheDocument(),
    );
  });

  test("invalidation entries run through the router on received events", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([CATALOG_CATEGORIES_PATH], { categories: [] });

    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(
        streamOf(connectedFrame, envelope("catalog.category.archived", 43)),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchImpl);

    renderProvider({ queryClient });

    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .find({ queryKey: [CATALOG_CATEGORIES_PATH] })
          ?.state.isInvalidated,
      ).toBe(true),
    );
  });

  test("a tenant switch stops the old stream and reconnects for the new workspace", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(
      new Response(streamOf(connectedFrame), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchImpl);

    const queryClient = new QueryClient();
    const first = renderProvider({ queryClient });

    await waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(1));

    // ActiveTenantSync would have synced the holder before the provider's
    // effect re-ran for the new workspace.
    setActiveTenant({
      organizationId: ORGANIZATION_ID,
      workspaceId: OTHER_WORKSPACE_ID,
    });

    first.view.rerender(
      <QueryClientProvider client={queryClient}>
        <ActiveWorkspaceContext.Provider
          value={{
            activeOrganization: ORGANIZATION,
            activeWorkspace: OTHER_WORKSPACE,
            switchToWorkspace: vi.fn(),
          }}
        >
          <EventStreamProvider>
            <StatusProbe />
            <EventsProbe />
          </EventStreamProvider>
        </ActiveWorkspaceContext.Provider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2));

    const [, secondInit] = fetchImpl.mock.calls[1];
    expect(secondInit.headers).toEqual({
      "x-organization-id": ORGANIZATION_ID,
      "x-workspace-id": OTHER_WORKSPACE_ID,
    });
  });

  test("without an active workspace the stream stays idle and no request is made", async () => {
    const fetchImpl = vi.fn();
    vi.stubGlobal("fetch", fetchImpl);

    renderProvider({ workspace: null });

    await waitFor(() =>
      expect(screen.getByText("status:idle")).toBeInTheDocument(),
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
