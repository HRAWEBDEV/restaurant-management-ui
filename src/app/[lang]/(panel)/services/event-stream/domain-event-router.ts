import type { QueryClient } from "@tanstack/react-query";

import { logError } from "@/utils/logger";

import type { DomainEventEnvelope } from "./domain-event";

/**
 * An event-type subscription filter. Either an exact dotted type
 * (`catalog.item.sold_out`) or a domain prefix ending in `.*`
 * (`catalog.*`, `floor.table.*`) that matches every type under it. The bare
 * `*` matches everything.
 */
type DomainEventPattern = string;

/**
 * Matches an event type against a subscription pattern. A `.*` suffix is a
 * prefix match on the dotted type — `order.*` matches both `order.created`
 * and `order.item.added` — and anything else is an exact match. The bare
 * `*` matches everything.
 */
function matchesEventPattern(
  pattern: DomainEventPattern,
  type: string,
): boolean {
  if (pattern === "*") return true;

  if (pattern.endsWith(".*")) {
    return type.startsWith(pattern.slice(0, -1));
  }

  return pattern === type;
}

type DomainEventHandlerContext = {
  queryClient: QueryClient;
};

type DomainEventHandler = (
  event: DomainEventEnvelope,
  context: DomainEventHandlerContext,
) => void;

type DomainEventSubscription = {
  patterns: readonly DomainEventPattern[];
  handler: DomainEventHandler;
};

type DomainEventRouter = {
  subscribe: (
    patterns: readonly DomainEventPattern[],
    handler: DomainEventHandler,
  ) => () => void;
  dispatch: (
    event: DomainEventEnvelope,
    context: DomainEventHandlerContext,
  ) => void;
  /** Test isolation: detaches every registered subscription. */
  reset: () => void;
};

/**
 * The client-side counterpart of the engine's post-commit bus: routes every
 * envelope received on the SSE stream to the subscriptions whose patterns
 * match its type. Mirrors the engine bus' delivery contract — dispatch is
 * synchronous and never throws (a handler rejection is logged and cannot
 * affect the connection or the other subscribers), and a snapshot of the
 * subscriptions is taken before iterating so handlers may unsubscribe
 * mid-dispatch.
 */
function createDomainEventRouter(): DomainEventRouter {
  const subscriptions = new Set<DomainEventSubscription>();

  function subscribe(
    patterns: readonly DomainEventPattern[],
    handler: DomainEventHandler,
  ): () => void {
    const subscription: DomainEventSubscription = { patterns, handler };
    subscriptions.add(subscription);

    return () => {
      subscriptions.delete(subscription);
    };
  }

  function dispatch(
    event: DomainEventEnvelope,
    context: DomainEventHandlerContext,
  ): void {
    for (const subscription of [...subscriptions]) {
      const matched = subscription.patterns.some((pattern) =>
        matchesEventPattern(pattern, event.type),
      );

      if (!matched) continue;

      try {
        subscription.handler(event, context);
      } catch (error) {
        logError("event_stream_handler_failed", {
          eventType: event.type,
          error,
        });
      }
    }
  }

  function reset(): void {
    subscriptions.clear();
  }

  return { subscribe, dispatch, reset };
}

export type {
  DomainEventHandler,
  DomainEventHandlerContext,
  DomainEventPattern,
  DomainEventRouter,
};
export { createDomainEventRouter, matchesEventPattern };
