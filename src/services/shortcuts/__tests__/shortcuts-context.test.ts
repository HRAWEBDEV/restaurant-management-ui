// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  SHORTCUTS_STORAGE_KEY,
  readStoredCustomHotkeys,
  readStoredCustomHotkeysFromWindow,
  writeStoredCustomHotkeys,
} from "../shortcuts-context";

type StorageStub = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

function createStorageStub(): StorageStub & { store: Map<string, string> } {
  const store = new Map<string, string>();

  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };
}

describe("shortcuts-context storage helpers", () => {
  let storage: ReturnType<typeof createStorageStub>;

  beforeEach(() => {
    storage = createStorageStub();
  });

  it("returns null when storage is unavailable", () => {
    expect(readStoredCustomHotkeys(null)).toBeNull();
  });

  it("returns null when nothing is stored", () => {
    expect(readStoredCustomHotkeys(storage)).toBeNull();
  });

  it("round-trips custom hotkeys", () => {
    writeStoredCustomHotkeys(storage, { "nav.new-order": "Mod+N" });

    expect(readStoredCustomHotkeys(storage)).toEqual({
      "nav.new-order": "Mod+N",
    });
  });

  it("rejects stored values that are not custom hotkey maps", () => {
    storage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify(["Mod+N"]));
    expect(readStoredCustomHotkeys(storage)).toBeNull();

    storage.setItem(SHORTCUTS_STORAGE_KEY, JSON.stringify({ a: 42 }));
    expect(readStoredCustomHotkeys(storage)).toBeNull();
  });

  it("returns null for corrupted json instead of throwing", () => {
    storage.setItem(SHORTCUTS_STORAGE_KEY, "{not json");

    expect(readStoredCustomHotkeys(storage)).toBeNull();
  });

  it("reads through window.localStorage on the client", () => {
    vi.stubGlobal(
      "window",
      { localStorage: storage } as unknown as typeof window,
    );

    expect(readStoredCustomHotkeysFromWindow()).toBeNull();

    writeStoredCustomHotkeys(storage, { "sidebar.toggle": null });
    expect(readStoredCustomHotkeysFromWindow()).toEqual({
      "sidebar.toggle": null,
    });

    vi.unstubAllGlobals();
  });

  it("returns null on the server (no window)", () => {
    expect(readStoredCustomHotkeysFromWindow()).toBeNull();
  });
});
