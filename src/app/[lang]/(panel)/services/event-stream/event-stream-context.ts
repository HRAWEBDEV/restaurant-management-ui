import { createContext, useContext, useEffect, useRef } from "react";

import type {
  DomainEventHandler,
  DomainEventPattern,
} from "./domain-event-router";
import type { EventStreamStatus } from "./sse-connection";

import { OutOfContextError } from "@/utils/out-of-context";

type EventStreamContextValue = {
  status: EventStreamStatus;
  subscribe: (
    patterns: readonly DomainEventPattern[],
    handler: DomainEventHandler,
  ) => () => void;
};

const EventStreamContext = createContext<EventStreamContextValue | null>(null);

function useEventStream(): EventStreamContextValue {
  const context = useContext(EventStreamContext);

  if (!context) {
    throw new OutOfContextError(
      "useEventStream",
      "EventStreamProvider",
    );
  }

  return context;
}

/**
 * Subscribes to the workspace's domain events by pattern. The subscription
 * lives for as long as the component does; the handler is kept in a ref so
 * it can be redefined per render without resubscribing (handlers are usually
 * inline closures). The handler never sees events outside the patterns —
 * pattern matching happens before the handler runs.
 *
 * Handlers must not throw (the router logs and swallows), and must be
 * synchronous — react to events by invalidating queries or setting state,
 * never by awaiting work inside the handler.
 */
function useDomainEvents(
  patterns: readonly DomainEventPattern[],
  handler: DomainEventHandler,
): void {
  const { subscribe } = useEventStream();

  const handlerRef = useRef(handler);
  const patternsRef = useRef(patterns);

  useEffect(() => {
    handlerRef.current = handler;
  });

  const patternsKey = patterns.join("\n");

  useEffect(() => {
    return subscribe(patternsRef.current, (event, context) => {
      handlerRef.current(event, context);
    });
  }, [subscribe, patternsKey]);
}

export type { EventStreamContextValue };
export { EventStreamContext, useDomainEvents, useEventStream };
