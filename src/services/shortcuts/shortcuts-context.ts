import type { CustomHotkeys } from "@tanstack/react-hotkeys";

import type { APP_HOTKEYS } from "./app-hotkeys";

export const SHORTCUTS_STORAGE_KEY = "shortcuts";

export type AppCustomHotkeys = CustomHotkeys<typeof APP_HOTKEYS>;

function isCustomHotkeys(value: unknown): value is AppCustomHotkeys {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  return Object.values(value as Record<string, unknown>).every(
    (entry) => typeof entry === "string" || entry === null,
  );
}

function readStoredCustomHotkeys(
  storage: Pick<Storage, "getItem"> | null,
): AppCustomHotkeys | null {
  if (!storage) {
    return null;
  }

  try {
    const raw = storage.getItem(SHORTCUTS_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);

    if (isCustomHotkeys(parsed)) {
      return parsed;
    }
  } catch {
    return null;
  }

  return null;
}

function readStoredCustomHotkeysFromWindow(): AppCustomHotkeys | null {
  if (typeof window === "undefined") {
    return null;
  }

  return readStoredCustomHotkeys(window.localStorage);
}

function writeStoredCustomHotkeys(
  storage: Pick<Storage, "setItem"> | null,
  customHotkeys: AppCustomHotkeys,
): void {
  if (!storage) {
    return;
  }

  try {
    storage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(customHotkeys));
  } catch {
    return;
  }
}

export {
  readStoredCustomHotkeys,
  readStoredCustomHotkeysFromWindow,
  writeStoredCustomHotkeys,
};
