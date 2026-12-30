import type { Query } from "@tanstack/react-query";

import type {
  DomainEventHandler,
  DomainEventPattern,
} from "./domain-event-router";

import { CATALOG_CATEGORIES_PATH } from "../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-category-service";
import { CATALOG_ITEMS_PATH } from "../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-item-service";
import { CATALOG_TAX_CLASSES_PATH } from "../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-settings-service";
import { CATALOG_STATIONS_PATH } from "../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-station-service";
import { CATALOG_MODIFIER_GROUPS_PATH } from "../../[organizationSlug]/[workspaceSlug]/menu/services/catalog-modifier-service";
import {
  FLOOR_SECTIONS_PATH,
  FLOOR_TABLES_PATH,
} from "../../[organizationSlug]/[workspaceSlug]/floor/services/floor-service";
import { RESERVATIONS_PATH } from "../../[organizationSlug]/[workspaceSlug]/reservations/services/reservation-service";
import { INVENTORY_INGREDIENTS_PATH } from "../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-ingredient-service";
import { INVENTORY_RECIPES_PATH } from "../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-recipe-service";
import { INVENTORY_STOCK_PATH } from "../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-stock-service";
import { INVENTORY_SUPPLIERS_PATH } from "../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-supplier-service";
import { INVENTORY_PURCHASE_ORDERS_PATH } from "../../[organizationSlug]/[workspaceSlug]/inventory/services/inventory-purchase-order-service";
import {
  ACTIVITY_PATH,
} from "@/services/activity-service";

type DomainEventInvalidation = {
  patterns: readonly DomainEventPattern[];
  handler: DomainEventHandler;
};

/** Invalidates every cached query under the given key roots (prefix match). */
function invalidateQueryKeys(...keys: string[]): DomainEventHandler {
  return (_event, { queryClient }) => {
    for (const key of keys) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

/** Invalidates every cached query matching the predicate. */
function invalidateQueriesMatching(
  predicate: (query: Query) => boolean,
): DomainEventHandler {
  return (_event, { queryClient }) => {
    void queryClient.invalidateQueries({ predicate });
  };
}

/** Runs several invalidation handlers for one entry. */
function combineEventHandlers(
  ...handlers: DomainEventHandler[]
): DomainEventHandler {
  return (event, context) => {
    for (const handler of handlers) {
      handler(event, context);
    }
  };
}

function hasQueryKeyRootPrefix(prefix: string) {
  return (query: Query): boolean => {
    const [root] = query.queryKey;

    return typeof root === "string" && root.startsWith(prefix);
  };
}

/**
 * Invalidates the per-entity activity feed queries of one entityType — the
 * history dialogs keyed as `[ACTIVITY_PATH, entityType, entityId]`. The feed
 * rows are written in the same transaction as the mutation's domain event,
 * so an open history dialog refreshes as the event arrives.
 */
function invalidateEntityActivity(entityType: string): DomainEventHandler {
  return (_event, { queryClient }) => {
    void queryClient.invalidateQueries({
      predicate: (query) =>
        query.queryKey[0] === ACTIVITY_PATH &&
        query.queryKey[1] === entityType,
    });
  };
}

// Per-entity catalog sub-resources (variants, availability windows, sold-out
// state, item↔group attachments, group modifiers, group nesting) are keyed by
// their dynamic paths, e.g. [getItemVariantsPath(itemId)] — the static roots
// cannot reach them, so these events also invalidate by predicate.
const isItemScopedQuery = (query: Query): boolean =>
  hasQueryKeyRootPrefix(`${CATALOG_ITEMS_PATH}/`)(query) ||
  hasQueryKeyRootPrefix(`${CATALOG_MODIFIER_GROUPS_PATH}/`)(query);

const isModifierGroupScopedQuery = hasQueryKeyRootPrefix(
  `${CATALOG_MODIFIER_GROUPS_PATH}/`,
);

/**
 * The phase-one consumer of the event stream: maps committed domain events
 * onto react-query cache invalidations. Events without a UI surface yet
 * (`order.*`, `kitchen.*`, stock counts, modifier depletion links) are
 * deliberately absent — extend this registry when their pages land.
 */
const DOMAIN_EVENT_INVALIDATIONS: readonly DomainEventInvalidation[] = [
  {
    patterns: ["catalog.category.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_CATEGORIES_PATH),
      // The category dialog's history feed (per-entity activity queries).
      invalidateEntityActivity("catalog_category"),
    ),
  },
  {
    patterns: ["catalog.tax_class.*"],
    handler: invalidateQueryKeys(CATALOG_TAX_CLASSES_PATH),
  },
  {
    patterns: ["catalog.station.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_STATIONS_PATH),
      // The station dialog's history feed (per-entity activity queries).
      invalidateEntityActivity("kitchen_station"),
    ),
  },
  {
    patterns: ["catalog.item.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_ITEMS_PATH),
      invalidateQueriesMatching(isItemScopedQuery),
      // The item dialog / item editor's history feed.
      invalidateEntityActivity("menu_item"),
    ),
  },
  {
    patterns: ["catalog.item_variant.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_ITEMS_PATH),
      invalidateQueriesMatching(isItemScopedQuery),
      // The variant dialog's history feed.
      invalidateEntityActivity("item_variant"),
    ),
  },
  {
    patterns: ["catalog.availability_window.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_ITEMS_PATH),
      invalidateQueriesMatching(isItemScopedQuery),
      // The availability panel's per-window history feed.
      invalidateEntityActivity("availability_window"),
    ),
  },
  {
    patterns: ["catalog.modifier_group.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(CATALOG_MODIFIER_GROUPS_PATH),
      invalidateQueriesMatching(isItemScopedQuery),
      // The modifier-group dialog's history feed.
      invalidateEntityActivity("modifier_group"),
    ),
  },
  {
    patterns: ["catalog.modifier.*"],
    handler: combineEventHandlers(
      invalidateQueriesMatching(isModifierGroupScopedQuery),
      // The modifier dialog's history feed.
      invalidateEntityActivity("modifier"),
    ),
  },
  {
    patterns: ["floor.section.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(FLOOR_SECTIONS_PATH),
      // The section dialog's history feed.
      invalidateEntityActivity("floor_section"),
    ),
  },
  {
    patterns: ["floor.table.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(FLOOR_TABLES_PATH),
      // The table dialog's history feed.
      invalidateEntityActivity("floor_table"),
    ),
  },
  // Seating flips the reserved table to seated and the engine emits its own
  // floor.table.* event for that, so reservations only invalidate their list.
  {
    patterns: ["floor.reservation.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(RESERVATIONS_PATH),
      // The reservation dialog's and list row menu's history feed.
      invalidateEntityActivity("reservation"),
    ),
  },
  {
    patterns: ["inventory.ingredient.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(INVENTORY_INGREDIENTS_PATH),
      // Stock rows embed their ingredient (name/unit), so ingredient
      // mutations reach the stock list too.
      invalidateQueryKeys(INVENTORY_STOCK_PATH),
      // The ingredient dialog's and list row menu's history feed.
      invalidateEntityActivity("ingredient"),
    ),
  },
  // A revision keys its event on the new version row, so the detail-scope
  // queries ([getRecipe]/...) also need the prefix sweep below.
  {
    patterns: ["inventory.recipe.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(INVENTORY_RECIPES_PATH),
      invalidateQueriesMatching(hasQueryKeyRootPrefix(`${INVENTORY_RECIPES_PATH}/`)),
      // The recipe dialog's and list row menu's history feed.
      invalidateEntityActivity("recipe"),
    ),
  },
  {
    patterns: ["inventory.movement.recorded"],
    handler: invalidateQueryKeys(INVENTORY_STOCK_PATH),
  },
  {
    patterns: ["inventory.supplier.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(INVENTORY_SUPPLIERS_PATH),
      // The supplier dialog's and list row menu's history feed.
      invalidateEntityActivity("supplier"),
    ),
  },
  // A receive keys its movement event on the ledger, but the order's own
  // status/received quantities ride the purchase_order events; the detail
  // queries ([getPurchaseOrder]/...) need the prefix sweep below.
  {
    patterns: ["inventory.purchase_order.*"],
    handler: combineEventHandlers(
      invalidateQueryKeys(INVENTORY_PURCHASE_ORDERS_PATH),
      invalidateQueriesMatching(
        hasQueryKeyRootPrefix(`${INVENTORY_PURCHASE_ORDERS_PATH}/`)
      ),
      // The detail dialog's and list row menu's history feed.
      invalidateEntityActivity("purchase_order"),
    ),
  },
  // Stock counts and modifier depletion links still have no UI surface —
  // extend this registry when their pages land.
];

export type { DomainEventInvalidation };
export { DOMAIN_EVENT_INVALIDATIONS };
