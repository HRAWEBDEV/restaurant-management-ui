import type { NavMainItem } from "@/components/app-sidebar";

export const DINING_VIEW_URL = "dining-view";

export const FLOOR_URL = "floor";

export const FLOOR_SUB_URLS = ["sections", "tables"] as const;

export type FloorSubUrl = (typeof FLOOR_SUB_URLS)[number];

export const RESERVATIONS_URL = "reservations";

export const MENU_URL = "menu";

export const MENU_SUB_URLS = [
  "items",
  "categories",
  "modifier-groups",
  "stations",
] as const;

export type MenuSubUrl = (typeof MENU_SUB_URLS)[number];

export const INVENTORY_URL = "inventory";

export const INVENTORY_SUB_URLS = [
  "ingredients",
  "recipes",
  "stock",
  "purchase-orders",
  "waste-adjustments",
  "par-levels",
  "suppliers",
  "unit-conversions",
] as const;

export type InventorySubUrl = (typeof INVENTORY_SUB_URLS)[number];

export const SETTINGS_URL = "settings";

export const SETTINGS_SUB_URLS = [
  "organizations",
  "workspaces",
  "members",
  "workspace-members",
] as const;

export type SettingsSubUrl = (typeof SETTINGS_SUB_URLS)[number];

const SETTINGS_LABEL_KEYS: Record<SettingsSubUrl, keyof NavItemsLabels> = {
  organizations: "organizations",
  workspaces: "workspaces",
  members: "members",
  "workspace-members": "workspaceMembers",
};

const FLOOR_SUB_LABEL_KEYS: Record<FloorSubUrl, keyof NavItemsLabels> = {
  sections: "floorSections",
  tables: "floorTables",
};

const MENU_SUB_LABEL_KEYS: Record<MenuSubUrl, keyof NavItemsLabels> = {
  items: "menuItems",
  categories: "menuCategories",
  "modifier-groups": "menuModifierGroups",
  stations: "menuStations",
};

const INVENTORY_SUB_LABEL_KEYS: Record<InventorySubUrl, keyof NavItemsLabels> = {
  ingredients: "inventoryIngredients",
  recipes: "inventoryRecipes",
  stock: "inventoryStock",
  "purchase-orders": "inventoryPurchaseOrders",
  "waste-adjustments": "inventoryWasteAdjustments",
  "par-levels": "inventoryParLevels",
  suppliers: "inventorySuppliers",
  "unit-conversions": "inventoryUnitConversions",
};

type NavItemsLabels = {
  diningView: string;
  floor: string;
  floorSections: string;
  floorTables: string;
  reservations: string;
  menu: string;
  menuItems: string;
  menuCategories: string;
  menuModifierGroups: string;
  menuStations: string;
  inventory: string;
  inventoryIngredients: string;
  inventoryRecipes: string;
  inventoryStock: string;
  inventoryPurchaseOrders: string;
  inventoryWasteAdjustments: string;
  inventoryParLevels: string;
  inventorySuppliers: string;
  inventoryUnitConversions: string;
  settings: string;
  organizations: string;
  workspaces: string;
  members: string;
  workspaceMembers: string;
};

function getNavItems(labels: NavItemsLabels): NavMainItem[] {
  // The dining view is a first-level page: it is the main operating surface
  // (arranging and following the tables live), so it leads the sidebar before
  // the configuration groups. Its grid reads sections and tables through the
  // engine's floor:read-gated endpoints.
  const diningViewItem: NavMainItem = {
    title: labels.diningView,
    url: DINING_VIEW_URL,
    permission: "floor:read",
  };

  // The reservations page reads the floor's planning records, so it hangs on
  // floor:read like the other floor surfaces; its mutations carry their own
  // floor:reservation:* grants (gated inside the page). It sits right after
  // the dining view: together they form the host-operations surface before
  // the configuration groups.
  const reservationsViewItem: NavMainItem = {
    title: labels.reservations,
    url: RESERVATIONS_URL,
    permission: "floor:read",
  };

  // Floor pages live one level deeper (floor/<sub>), so sub-item urls carry
  // the parent segment for href resolution and active-state matching. Every
  // sub-page reads the floor map, so the whole group hangs on floor:read.
  const floorItem: NavMainItem = {
    title: labels.floor,
    url: FLOOR_URL,
    permission: "floor:read",
    items: FLOOR_SUB_URLS.map((url) => ({
      title: labels[FLOOR_SUB_LABEL_KEYS[url]],
      url: `${FLOOR_URL}/${url}`,
    })),
  };

  // Menu pages live one level deeper (menu/<sub>), so sub-item urls carry
  // the parent segment for href resolution and active-state matching. Every
  // sub-page reads the catalog, so the whole group hangs on catalog:read.
  const menuItem: NavMainItem = {
    title: labels.menu,
    url: MENU_URL,
    permission: "catalog:read",
    items: MENU_SUB_URLS.map((url) => ({
      title: labels[MENU_SUB_LABEL_KEYS[url]],
      url: `${MENU_URL}/${url}`,
    })),
  };

  // Inventory pages live one level deeper (inventory/<sub>), so sub-item
  // urls carry the parent segment for href resolution and active-state
  // matching. Every sub-page reads the inventory domain, so the whole group
  // hangs on inventory:read.
  const inventoryItem: NavMainItem = {
    title: labels.inventory,
    url: INVENTORY_URL,
    permission: "inventory:read",
    items: INVENTORY_SUB_URLS.map((url) => ({
      title: labels[INVENTORY_SUB_LABEL_KEYS[url]],
      url: `${INVENTORY_URL}/${url}`,
    })),
  };

  // Settings pages list the caller's own memberships — the engine answers
  // them by membership, not by a permission grant, so nothing is gated here.
  const settingsItem: NavMainItem = {
    title: labels.settings,
    url: SETTINGS_URL,
    items: SETTINGS_SUB_URLS.map((url) => ({
      title: labels[SETTINGS_LABEL_KEYS[url]],
      url,
    })),
  };

  return [
    diningViewItem,
    reservationsViewItem,
    floorItem,
    menuItem,
    inventoryItem,
    settingsItem,
  ];
}

export type { NavItemsLabels };
export { getNavItems };
