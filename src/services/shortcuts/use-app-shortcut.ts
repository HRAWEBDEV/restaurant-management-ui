"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import type { HotkeyCallback } from "@tanstack/react-hotkeys";

import { APP_HOTKEYS, type AppShortcutId } from "./app-hotkeys";

function useAppShortcut(id: AppShortcutId, callback: HotkeyCallback): void {
  useHotkey(APP_HOTKEYS[id], callback);
}

export { useAppShortcut };
