import type { NavMainItem } from "@/components/app-sidebar";

export const NAV_URLS = ["dining-view", "tables-rack", "new-order"] as const;

export type NavUrl = (typeof NAV_URLS)[number];

type NavItemsLabels = {
  diningView: string;
  tablesRack: string;
  newOrder: string;
};

const NAV_LABEL_KEYS: Record<NavUrl, keyof NavItemsLabels> = {
  "dining-view": "diningView",
  "tables-rack": "tablesRack",
  "new-order": "newOrder",
};

function getNavItems(labels: NavItemsLabels): NavMainItem[] {
  return NAV_URLS.map((url) => ({
    title: labels[NAV_LABEL_KEYS[url]],
    url,
  }));
}

export type { NavItemsLabels };
export { getNavItems };
