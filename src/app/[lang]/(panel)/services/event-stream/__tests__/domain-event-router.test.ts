import { afterEach, describe, expect, test, vi } from "vitest";

import type { DomainEventEnvelope } from "../domain-event";
import {
  createDomainEventRouter,
  matchesEventPattern,
  type DomainEventHandler,
} from "../domain-event-router";

function envelope(type: string): DomainEventEnvelope {
  return {
    id: 42,
    type,
    workspaceId: "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    occurredAt: "2026-12-28T10:00:00.000Z",
    payload: {},
  };
}

const context = { queryClient: {} as never };

afterEach(() => {
  vi.restoreAllMocks();
});

describe("matchesEventPattern", () => {
  test("matches an exact type", () => {
    expect(
      matchesEventPattern("catalog.item.sold_out", "catalog.item.sold_out"),
    ).toBe(true);
    expect(
      matchesEventPattern("catalog.item.sold_out", "catalog.item.restocked"),
    ).toBe(false);
  });

  test("matches a domain prefix ending in .*", () => {
    expect(matchesEventPattern("catalog.*", "catalog.category.created")).toBe(
      true,
    );
    expect(
      matchesEventPattern("order.*", "order.created"),
    ).toBe(true);
    expect(
      matchesEventPattern("order.*", "order.item.added"),
    ).toBe(true);
    expect(matchesEventPattern("catalog.*", "catalogx.category.created")).toBe(
      false,
    );
    expect(matchesEventPattern("floor.table.*", "floor.section.created")).toBe(
      false,
    );
  });

  test("the bare * matches everything", () => {
    expect(matchesEventPattern("*", "kitchen.ticket.ready")).toBe(true);
  });
});

describe("createDomainEventRouter", () => {
  test("dispatches to every matching subscription", () => {
    const router = createDomainEventRouter();
    const all: string[] = [];
    const catalog: string[] = [];

    router.subscribe(["*"], (event) => {
      all.push(event.type);
    });
    router.subscribe(["catalog.*"], (event) => {
      catalog.push(event.type);
    });

    router.dispatch(envelope("catalog.category.created"), context);
    router.dispatch(envelope("order.created"), context);

    expect(all).toEqual(["catalog.category.created", "order.created"]);
    expect(catalog).toEqual(["catalog.category.created"]);
  });

  test("an unsubscribe detaches only that subscription", () => {
    const router = createDomainEventRouter();
    const received: string[] = [];

    const unsubscribe = router.subscribe(["catalog.*"], (event) => {
      received.push(event.type);
    });

    router.dispatch(envelope("catalog.item.created"), context);
    unsubscribe();
    router.dispatch(envelope("catalog.item.created"), context);

    expect(received).toEqual(["catalog.item.created"]);
  });

  test("a handler may unsubscribe mid-dispatch without breaking the loop", () => {
    const router = createDomainEventRouter();
    const received: string[] = [];

    router.subscribe(["catalog.*"], (event) => {
      received.push(event.type);
      router.reset();
    });
    router.subscribe(["*"], (event) => {
      received.push(event.type);
    });

    router.dispatch(envelope("catalog.item.created"), context);

    expect(received).toEqual(["catalog.item.created", "catalog.item.created"]);
  });

  test("a throwing handler is logged and never propagates", () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    const router = createDomainEventRouter();
    const received: string[] = [];

    router.subscribe(["*"], () => {
      throw new Error("boom");
    });
    router.subscribe(["*"], (event) => {
      received.push(event.type);
    });

    expect(() => router.dispatch(envelope("order.created"), context)).not.toThrow();
    expect(received).toEqual(["order.created"]);
    expect(logError).toHaveBeenCalledWith(
      expect.objectContaining({
        event: "event_stream_handler_failed",
        eventType: "order.created",
      }),
    );
  });

  test("the handler receives the dispatch context", () => {
    const router = createDomainEventRouter();
    const handler = vi.fn<DomainEventHandler>();
    router.subscribe(["*"], handler);

    router.dispatch(envelope("order.created"), context);

    expect(handler).toHaveBeenCalledWith(envelope("order.created"), context);
  });
});
