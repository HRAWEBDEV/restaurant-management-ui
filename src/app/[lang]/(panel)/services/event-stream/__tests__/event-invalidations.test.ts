import { describe, expect, test } from "vitest";
import { QueryClient } from "@tanstack/react-query";

import { DOMAIN_EVENT_INVALIDATIONS } from "../event-invalidations";
import type { DomainEventEnvelope } from "../domain-event";
import type { DomainEventHandler } from "../domain-event-router";

import { CATALOG_CATEGORIES_PATH } from "../../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-category-service";
import { CATALOG_ITEMS_PATH } from "../../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-item-service";
import { CATALOG_MODIFIER_GROUPS_PATH } from "../../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-modifier-service";
import {
  FLOOR_SECTIONS_PATH,
  FLOOR_TABLES_PATH,
} from "../../../[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import { RESERVATIONS_PATH } from "../../../[organizationSlug]/[workspaceSlug]/reservations/services/reservation-service";
import { INVENTORY_INGREDIENTS_PATH } from "../../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-ingredient-service";
import { INVENTORY_STOCK_PATH } from "../../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-stock-service";
import { INVENTORY_SUPPLIERS_PATH } from "../../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-supplier-service";
import { ACTIVITY_PATH } from "@/services/activity-service";

const WORKSPACE_ID = "8f3c1a4e-6b7d-4c2a-9e1f-0d5b7a3c2e01";

function envelope(type: string, payload: Record<string, unknown> = {}): DomainEventEnvelope {
  return {
    id: 42,
    type,
    workspaceId: WORKSPACE_ID,
    occurredAt: "2026-12-28T10:00:00.000Z",
    payload,
  };
}

/** Finds the registry entry whose first pattern matches the given type. */
function handlerFor(type: string): DomainEventHandler {
  const entry = DOMAIN_EVENT_INVALIDATIONS.find(({ patterns }) =>
    patterns.some(
      (pattern) =>
        pattern === type ||
        (pattern.endsWith(".*") && type.startsWith(pattern.slice(0, -1))) ||
        pattern === "*",
    ),
  );

  if (!entry) throw new Error(`no registry entry for ${type}`);

  return entry.handler;
}

describe("DOMAIN_EVENT_INVALIDATIONS", () => {
  test("every entry has at least one pattern", () => {
    for (const { patterns } of DOMAIN_EVENT_INVALIDATIONS) {
      expect(patterns.length).toBeGreaterThan(0);
    }
  });

  test("catalog.category.* invalidates the categories list", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([CATALOG_CATEGORIES_PATH], { categories: [] });
    queryClient.setQueryData([CATALOG_CATEGORIES_PATH, "archived"], {
      categories: [],
    });

    handlerFor("catalog.category.created")(
      envelope("catalog.category.created"),
      { queryClient },
    );

    const states = queryClient.getQueryCache().getAll();
    expect(states).toHaveLength(2);
    for (const state of states) {
      expect(state.state.isInvalidated).toBe(true);
    }
  });

  test("catalog.category.* invalidates that entity's activity feed queries only", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([ACTIVITY_PATH, "catalog_category", "c1"], {
      activity: [],
    });
    queryClient.setQueryData([ACTIVITY_PATH, "menu_item", "i1"], {
      activity: [],
    });

    handlerFor("catalog.category.updated")(
      envelope("catalog.category.updated"),
      { queryClient },
    );

    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [ACTIVITY_PATH, "catalog_category", "c1"] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [ACTIVITY_PATH, "menu_item", "i1"] })
        ?.state.isInvalidated,
    ).toBe(false);
  });

  test("catalog.item.* invalidates the items list and item-scoped queries", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([CATALOG_ITEMS_PATH, { search: "tea" }], {
      items: [],
    });
    queryClient.setQueryData([`${CATALOG_ITEMS_PATH}/item-1/variants`], {
      variants: [],
    });
    queryClient.setQueryData([`${CATALOG_MODIFIER_GROUPS_PATH}/g1/modifiers`], {
      modifiers: [],
    });
    queryClient.setQueryData([CATALOG_CATEGORIES_PATH], { categories: [] });

    handlerFor("catalog.item.sold_out")(envelope("catalog.item.sold_out"), {
      queryClient,
    });

    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [CATALOG_ITEMS_PATH, { search: "tea" }] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [`${CATALOG_ITEMS_PATH}/item-1/variants`] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [`${CATALOG_MODIFIER_GROUPS_PATH}/g1/modifiers`] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [CATALOG_CATEGORIES_PATH] })
        ?.state.isInvalidated,
    ).toBe(false);
  });

  test("catalog.modifier.* does not invalidate the groups list, only per-group queries", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([CATALOG_MODIFIER_GROUPS_PATH], { groups: [] });
    queryClient.setQueryData([`${CATALOG_MODIFIER_GROUPS_PATH}/g1/children`], {
      children: [],
    });
    queryClient.setQueryData([`${CATALOG_ITEMS_PATH}/item-1/variants`], {
      variants: [],
    });

    handlerFor("catalog.modifier.created")(
      envelope("catalog.modifier.created"),
      { queryClient },
    );

    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [CATALOG_MODIFIER_GROUPS_PATH] })
        ?.state.isInvalidated,
    ).toBe(false);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [`${CATALOG_MODIFIER_GROUPS_PATH}/g1/children`] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [`${CATALOG_ITEMS_PATH}/item-1/variants`] })
        ?.state.isInvalidated,
    ).toBe(false);
  });

  test("floor.* invalidates the sections/tables/reservations lists separately", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([FLOOR_SECTIONS_PATH], { sections: [] });
    queryClient.setQueryData([FLOOR_TABLES_PATH], { tables: [] });
    queryClient.setQueryData([RESERVATIONS_PATH], { reservations: [] });

    handlerFor("floor.section.updated")(envelope("floor.section.updated"), {
      queryClient,
    });
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [FLOOR_SECTIONS_PATH] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [FLOOR_TABLES_PATH] })
        ?.state.isInvalidated,
    ).toBe(false);

    handlerFor("floor.table.seated")(envelope("floor.table.seated"), {
      queryClient,
    });
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [FLOOR_TABLES_PATH] })
        ?.state.isInvalidated,
    ).toBe(true);

    handlerFor("floor.reservation.seated")(
      envelope("floor.reservation.seated"),
      { queryClient },
    );
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [RESERVATIONS_PATH] })
        ?.state.isInvalidated,
    ).toBe(true);
  });

  test("floor.reservation.* is not swallowed by the floor.table prefix", () => {
    // floor.table.* must not match floor.reservation.seated — otherwise a
    // seating event would double-invalidate and vice versa.
    const queryClient = new QueryClient();
    queryClient.setQueryData([FLOOR_TABLES_PATH], { tables: [] });

    handlerFor("floor.reservation.created")(
      envelope("floor.reservation.created"),
      { queryClient },
    );

    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [FLOOR_TABLES_PATH] })
        ?.state.isInvalidated,
    ).toBe(false);
  });

  test("inventory events invalidate their lists", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData([INVENTORY_INGREDIENTS_PATH], {
      ingredients: [],
    });
    queryClient.setQueryData([INVENTORY_STOCK_PATH, "belowPar"], {
      rows: [],
    });
    queryClient.setQueryData([INVENTORY_SUPPLIERS_PATH], { suppliers: [] });

    handlerFor("inventory.ingredient.archived")(
      envelope("inventory.ingredient.archived"),
      { queryClient },
    );
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [INVENTORY_INGREDIENTS_PATH] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [INVENTORY_STOCK_PATH, "belowPar"] })
        ?.state.isInvalidated,
    ).toBe(true);

    handlerFor("inventory.movement.recorded")(
      envelope("inventory.movement.recorded"),
      { queryClient },
    );
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [INVENTORY_STOCK_PATH, "belowPar"] })
        ?.state.isInvalidated,
    ).toBe(true);
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [INVENTORY_SUPPLIERS_PATH] })
        ?.state.isInvalidated,
    ).toBe(false);

    handlerFor("inventory.supplier.updated")(
      envelope("inventory.supplier.updated"),
      { queryClient },
    );
    expect(
      queryClient
        .getQueryCache()
        .find({ queryKey: [INVENTORY_SUPPLIERS_PATH] })
        ?.state.isInvalidated,
    ).toBe(true);
  });
});
