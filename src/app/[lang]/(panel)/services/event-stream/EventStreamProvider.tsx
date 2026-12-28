"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
  getActiveTenant,
  ORGANIZATION_ID_HEADER,
  WORKSPACE_ID_HEADER,
} from "@/services/tenant-headers";

import { createDomainEventRouter } from "./domain-event-router";
import { useActiveWorkspace } from "../active-workspace-context";
import {
  createSseEventStream,
  type EventStreamStatus,
} from "./sse-connection";
import {
  EventStreamContext,
  type EventStreamContextValue,
} from "./event-stream-context";
import { DOMAIN_EVENT_INVALIDATIONS } from "./event-invalidations";

const EVENTS_PATH = "/v1/workspace/events";

type EventStreamProviderProps = {
  children: ReactNode;
};

/**
 * The single live connection to the engine's workspace event stream
 * (`GET /v1/workspace/events`). Mounted once in the panel layout — inside
 * `ActiveWorkspaceProvider`, *after* `ActiveTenantSync` in tree order so the
 * tenant-header holder is always synced before the connection opens — it
 * fans every received event out through the domain event router, and the
 * query-invalidation registry (DOMAIN_EVENT_INVALIDATIONS) is subscribed
 * here so feature caches refresh without any feature touching the stream
 * directly.
 *
 * The connection is keyed by the active tenant: switching workspace or
 * organization tears the stream down and opens a new one, resuming from the
 * last received seq (the seq is a global cursor across workspaces, so it
 * stays valid). The tenant headers are read from the holder at every
 * (re)connect, never captured per call.
 */
function EventStreamProvider({ children }: EventStreamProviderProps) {
  const { activeOrganization, activeWorkspace } = useActiveWorkspace();
  const queryClient = useQueryClient();

  const organizationId = activeOrganization?.id ?? null;
  const workspaceId = activeWorkspace?.id ?? null;

  // One router for the provider's lifetime (stable instance, never
  // re-created on re-render).
  const [router] = useState(createDomainEventRouter);

  // The last received event seq. Survives tenant switches (the seq is a
  // global cursor) so a reconnecting stream never replays stale events.
  const cursorRef = useRef<number | null>(null);
  const [status, setStatus] = useState<EventStreamStatus>("idle");

  useEffect(() => {
    if (!organizationId || !workspaceId) return;

    const stream = createSseEventStream({
      baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api",
      path: EVENTS_PATH,
      getTenantHeaders: () => getActiveTenant(),
      organizationIdHeader: ORGANIZATION_ID_HEADER,
      workspaceIdHeader: WORKSPACE_ID_HEADER,
      initialSeq: cursorRef.current,
      onEvent: (event) => {
        cursorRef.current = event.id;
        router.dispatch(event, { queryClient });
      },
      onStatus: setStatus,
    });

    stream.start();

    return () => {
      // Also drives the status back to idle through onStatus.
      stream.stop();
    };
  }, [organizationId, workspaceId, queryClient, router]);

  useEffect(() => {
    const unsubscribers = DOMAIN_EVENT_INVALIDATIONS.map(
      ({ patterns, handler }) => router.subscribe(patterns, handler),
    );

    return () => {
      for (const unsubscribe of unsubscribers) {
        unsubscribe();
      }
    };
  }, [router]);

  const value = useMemo<EventStreamContextValue>(
    () => ({
      status,
      subscribe: router.subscribe,
    }),
    [status, router],
  );

  return (
    <EventStreamContext.Provider value={value}>
      {children}
    </EventStreamContext.Provider>
  );
}

export type { EventStreamProviderProps };
export { EventStreamProvider };
