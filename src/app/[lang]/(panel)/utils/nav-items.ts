import type { NavMainItem } from "@/components/app-sidebar";

type NavItemsLabels = {
  diningView: string;
  tablesRack: string;
  newOrder: string;
};

function getNavItems(labels: NavItemsLabels): NavMainItem[] {
  return [
    {
      title: labels.diningView,
      url: "dining-view",
    },
    {
      title: labels.tablesRack,
      url: "tables-rack",
    },
    {
      title: labels.newOrder,
      url: "new-order",
    },
  ];
}

export type { NavItemsLabels };
export { getNavItems };
