import type { NavMainItem } from "@/components/app-sidebar";

export const NAV_URLS = ["dining-view", "tables-rack", "new-order"] as const;

export type NavUrl = (typeof NAV_URLS)[number];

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

type NavItemsLabels = {
  diningView: string;
  tablesRack: string;
  newOrder: string;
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

  const settingsItem: NavMainItem = {
    title: labels.settings,
    url: SETTINGS_URL,
    items: SETTINGS_SUB_URLS.map((url) => ({
      title: labels[SETTINGS_LABEL_KEYS[url]],
      url,
    })),
  };

  return [...mainItems, settingsItem];
}

export type { NavItemsLabels };
export { getNavItems };
