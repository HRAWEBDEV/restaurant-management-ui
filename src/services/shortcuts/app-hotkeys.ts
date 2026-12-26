import { defineAppHotkeys } from "@tanstack/react-hotkeys";

import type { FloorSubUrl } from "@/app/[lang]/(panel)/utils/nav-items";

export type AppShortcutGroup = "general" | "navigation";

export type NavShortcutId = `nav.${FloorSubUrl}`;

const NAV_SHORTCUT_IDS: readonly NavShortcutId[] = [
  "nav.sections",
  "nav.tables",
];

export const APP_HOTKEYS = defineAppHotkeys({
  "nav.sections": {
    hotkey: "Mod+1",
    meta: { name: "Go to sections", group: "navigation" },
  },
  "nav.tables": {
    hotkey: "Mod+2",
    meta: { name: "Go to tables", group: "navigation" },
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
