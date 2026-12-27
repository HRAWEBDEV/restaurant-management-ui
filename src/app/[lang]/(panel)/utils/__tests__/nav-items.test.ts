import { describe, expect, test } from "vitest";

import { getNavItems } from "../nav-items";

const labels = {
  diningView: "نمای سالن",
  floor: "سالن",
  floorSections: "بخش‌ها",
  floorTables: "میزها",
  reservations: "رزروها",
  menu: "منو",
  menuItems: "آیتم‌ها",
  menuCategories: "دسته‌بندی‌ها",
  menuModifierGroups: "گروه‌های افزودنی",
  menuStations: "ایستگاه‌های آشپزخانه",
  settings: "تنظیمات",
  organizations: "سازمان‌ها",
  workspaces: "فضاهای کاری",
  members: "اعضای سازمان",
  workspaceMembers: "اعضای فضای کاری",
};

describe("getNavItems", () => {
  test("leads with the first-level dining view item", () => {
    const items = getNavItems(labels);

    expect(items[0]).toEqual({
      title: "نمای سالن",
      url: "dining-view",
      permission: "floor:read",
    });
  });

  test("inserts the reservations item right after the dining view", () => {
    const items = getNavItems(labels);

    expect(items[1]).toEqual({
      title: "رزروها",
      url: "reservations",
      permission: "floor:read",
    });
  });

  test("inserts the floor item with its prefixed sub items after reservations", () => {
    const items = getNavItems(labels);
    const floorItem = items.find((item) => item.url === "floor");

    expect(floorItem).toEqual({
      title: "سالن",
      url: "floor",
      permission: "floor:read",
      items: [
        { title: "بخش‌ها", url: "floor/sections" },
        { title: "میزها", url: "floor/tables" },
      ],
    });

    expect(items[2].url).toBe("floor");
  });

  test("inserts the menu item with its prefixed sub items before settings", () => {
    const items = getNavItems(labels);
    const menuItem = items.find((item) => item.url === "menu");

    expect(menuItem).toEqual({
      title: "منو",
      url: "menu",
      permission: "catalog:read",
      items: [
        { title: "آیتم‌ها", url: "menu/items" },
        { title: "دسته‌بندی‌ها", url: "menu/categories" },
        { title: "گروه‌های افزودنی", url: "menu/modifier-groups" },
        { title: "ایستگاه‌های آشپزخانه", url: "menu/stations" },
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

  test("orders the groups dining-view, reservations, floor, menu, settings", () => {
    const items = getNavItems(labels);

    expect(items.map((item) => item.url)).toEqual([
      "dining-view",
      "reservations",
      "floor",
      "menu",
      "settings",
    ]);
  });

  test("hangs the reservations item on floor:read", () => {
    const items = getNavItems(labels);

    expect(items[1]).toEqual({
      title: "رزروها",
      url: "reservations",
      permission: "floor:read",
    });
  });
});
