import { describe, expect, test } from "vitest";

import { getNavItems } from "../nav-items";

const labels = {
  diningView: "نمای سالن‌ها",
  tablesRack: "رک میزها",
  newOrder: "ثبت سفارش",
  menu: "منو",
  menuItems: "آیتم‌ها",
  menuCategories: "دسته‌بندی‌ها",
  menuModifierGroups: "گروه‌های افزودنی",
  settings: "تنظیمات",
  organizations: "سازمان‌ها",
  workspaces: "فضاهای کاری",
  members: "اعضای سازمان",
  workspaceMembers: "اعضای فضای کاری",
};

describe("getNavItems", () => {
  test("inserts the menu item with its prefixed sub items before settings", () => {
    const items = getNavItems(labels);
    const menuItem = items.find((item) => item.url === "menu");

    expect(menuItem).toEqual({
      title: "منو",
      url: "menu",
      items: [
        { title: "آیتم‌ها", url: "menu/items" },
        { title: "دسته‌بندی‌ها", url: "menu/categories" },
        { title: "گروه‌های افزودنی", url: "menu/modifier-groups" },
      ],
    });

    const settingsIndex = items.findIndex((item) => item.url === "settings");
    const menuIndex = items.findIndex((item) => item.url === "menu");

    expect(menuIndex).toBe(settingsIndex - 1);
  });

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
      "menu",
      "settings",
    ]);
  });
});
