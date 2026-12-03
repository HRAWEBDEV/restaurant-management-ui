import { defineAppHotkeys } from "@tanstack/react-hotkeys";

import type { NavUrl } from "@/app/[lang]/(panel)/utils/nav-items";

export type AppShortcutGroup = "general" | "navigation";

export type NavShortcutId = `nav.${NavUrl}`;

const NAV_SHORTCUT_IDS: readonly NavShortcutId[] = [
  "nav.dining-view",
  "nav.tables-rack",
  "nav.new-order",
];

export const APP_HOTKEYS = defineAppHotkeys({
  "nav.dining-view": {
    hotkey: "Mod+1",
    meta: { name: "Go to dining view", group: "navigation" },
  },
  "nav.tables-rack": {
    hotkey: "Mod+2",
    meta: { name: "Go to tables rack", group: "navigation" },
  },
  "nav.new-order": {
    hotkey: "Mod+3",
    meta: { name: "Start new order", group: "navigation" },
  },
  "sidebar.toggle": {
    hotkey: "Mod+B",
    meta: { name: "Toggle sidebar", group: "general" },
  },
  "settings.open": {
    hotkey: "Mod+,",
    meta: { name: "Open settings", group: "general" },
  },
});

declare module "@tanstack/hotkeys" {
  interface Register {
    appHotkeys: typeof APP_HOTKEYS;
  }
}

export type AppShortcutId = keyof typeof APP_HOTKEYS;

export const APP_SHORTCUT_IDS = Object.keys(APP_HOTKEYS) as AppShortcutId[];

export function isNavShortcutId(id: string): id is NavShortcutId {
  return NAV_SHORTCUT_IDS.includes(id as NavShortcutId);
}
