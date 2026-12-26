import type { NavMainItem } from "@/components/app-sidebar";

export const DINING_VIEW_URL = "dining-view";

export const FLOOR_URL = "floor";

export const FLOOR_SUB_URLS = ["sections", "tables"] as const;

export type FloorSubUrl = (typeof FLOOR_SUB_URLS)[number];

export const MENU_URL = "menu";

export const MENU_SUB_URLS = ["items", "categories", "modifier-groups"] as const;

export type MenuSubUrl = (typeof MENU_SUB_URLS)[number];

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
};

type NavItemsLabels = {
  diningView: string;
  floor: string;
  floorSections: string;
  floorTables: string;
  menu: string;
  menuItems: string;
  menuCategories: string;
  menuModifierGroups: string;
  settings: string;
  organizations: string;
  workspaces: string;
  members: string;
  workspaceMembers: string;
};

function getNavItems(labels: NavItemsLabels): NavMainItem[] {
  // The dining view is a first-level page: it is the main operating surface
  // (arranging and following the tables live), so it leads the sidebar before
  // the configuration groups.
  const diningViewItem: NavMainItem = {
    title: labels.diningView,
    url: DINING_VIEW_URL,
  };

  // Floor pages live one level deeper (floor/<sub>), so sub-item urls carry
  // the parent segment for href resolution and active-state matching.
  const floorItem: NavMainItem = {
    title: labels.floor,
    url: FLOOR_URL,
    items: FLOOR_SUB_URLS.map((url) => ({
      title: labels[FLOOR_SUB_LABEL_KEYS[url]],
      url: `${FLOOR_URL}/${url}`,
    })),
  };

  // Menu pages live one level deeper (menu/<sub>), so sub-item urls carry
  // the parent segment for href resolution and active-state matching.
  const menuItem: NavMainItem = {
    title: labels.menu,
    url: MENU_URL,
    items: MENU_SUB_URLS.map((url) => ({
      title: labels[MENU_SUB_LABEL_KEYS[url]],
      url: `${MENU_URL}/${url}`,
    })),
  };

  const settingsItem: NavMainItem = {
    title: labels.settings,
    url: SETTINGS_URL,
    items: SETTINGS_SUB_URLS.map((url) => ({
      title: labels[SETTINGS_LABEL_KEYS[url]],
      url,
    })),
  };

  return [diningViewItem, floorItem, menuItem, settingsItem];
}

export type { NavItemsLabels };
export { getNavItems };
