import { describe, expect, test } from "vitest";

import { getNavItems } from "../nav-items";

const labels = {
  diningView: "نمای سالن‌ها",
  tablesRack: "رک میزها",
  newOrder: "ثبت سفارش",
  settings: "تنظیمات",
  organizations: "سازمان‌ها",
  workspaces: "فضاهای کاری",
  members: "اعضای سازمان",
  workspaceMembers: "اعضای فضای کاری",
};

describe("getNavItems", () => {
  test("appends the settings item with its sub items", () => {
    const items = getNavItems(labels);
    const settingsItem = items[items.length - 1];

    expect(settingsItem.title).toBe("تنظیمات");
    expect(settingsItem.url).toBe("settings");
    expect(settingsItem.items).toEqual([
      { title: "سازمان‌ها", url: "organizations" },
      { title: "فضاهای کاری", url: "workspaces" },
      { title: "اعضای سازمان", url: "members" },
      { title: "اعضای فضای کاری", url: "workspace-members" },
    ]);
  });

  test("keeps the flat main items first", () => {
    const items = getNavItems(labels);

    expect(items.map((item) => item.url)).toEqual([
      "dining-view",
      "tables-rack",
      "new-order",
      "settings",
    ]);
  });
});
