import type { NavMainItem } from "@/components/app-sidebar";

export const NAV_URLS = ["dining-view", "tables-rack", "new-order"] as const;

export type NavUrl = (typeof NAV_URLS)[number];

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

const MENU_SUB_LABEL_KEYS: Record<MenuSubUrl, keyof NavItemsLabels> = {
  items: "menuItems",
  categories: "menuCategories",
  "modifier-groups": "menuModifierGroups",
};

type NavItemsLabels = {
  diningView: string;
  tablesRack: string;
  newOrder: string;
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

const NAV_LABEL_KEYS: Record<NavUrl, keyof NavItemsLabels> = {
  "dining-view": "diningView",
  "tables-rack": "tablesRack",
  "new-order": "newOrder",
};

function getNavItems(labels: NavItemsLabels): NavMainItem[] {
  const mainItems = NAV_URLS.map((url) => ({
    title: labels[NAV_LABEL_KEYS[url]],
    url,
  }));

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

  return [...mainItems, menuItem, settingsItem];
}

export type { NavItemsLabels };
export { getNavItems };
