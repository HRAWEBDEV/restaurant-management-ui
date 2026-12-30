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
  inventory: "انبار",
  inventoryIngredients: "مواد اولیه",
  inventoryRecipes: "دستور پخت‌ها",
  inventoryStock: "موجودی",
  inventoryPurchaseOrders: "سفارش‌های خرید",
  inventoryWasteAdjustments: "ضایعات و تعدیل",
  inventoryParLevels: "سطوح استاندارد موجودی",
  inventorySuppliers: "تأمین‌کنندگان",
  inventoryUnitConversions: "تبدیل واحدها",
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

  test("inserts the menu item with its prefixed sub items before inventory", () => {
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

    const inventoryIndex = items.findIndex((item) => item.url === "inventory");
    const menuIndex = items.findIndex((item) => item.url === "menu");

    expect(menuIndex).toBe(inventoryIndex - 1);
  });

  test("inserts the inventory item with its prefixed sub items before settings", () => {
    const items = getNavItems(labels);
    const inventoryItem = items.find((item) => item.url === "inventory");

    expect(inventoryItem).toEqual({
      title: "انبار",
      url: "inventory",
      permission: "inventory:read",
      items: [
        { title: "مواد اولیه", url: "inventory/ingredients" },
        { title: "دستور پخت‌ها", url: "inventory/recipes" },
        { title: "موجودی", url: "inventory/stock" },
        { title: "سفارش‌های خرید", url: "inventory/purchase-orders" },
        { title: "ضایعات و تعدیل", url: "inventory/waste-adjustments" },
        { title: "سطوح استاندارد موجودی", url: "inventory/par-levels" },
        { title: "تأمین‌کنندگان", url: "inventory/suppliers" },
        { title: "تبدیل واحدها", url: "inventory/unit-conversions" },
      ],
    });

    const settingsIndex = items.findIndex((item) => item.url === "settings");
    const inventoryIndex = items.findIndex((item) => item.url === "inventory");

    expect(inventoryIndex).toBe(settingsIndex - 1);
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

  test("orders the groups dining-view, reservations, floor, menu, inventory, settings", () => {
    const items = getNavItems(labels);

    expect(items.map((item) => item.url)).toEqual([
      "dining-view",
      "reservations",
      "floor",
      "menu",
      "inventory",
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
