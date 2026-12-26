import { describe, expect, it } from "vitest";

import { FLOOR_SUB_URLS } from "@/app/[lang]/(panel)/utils/nav-items";
import { SETTINGS_PANELS } from "@/app/[lang]/(panel)/settings/services/settings-context";
import {
  APP_HOTKEYS,
  APP_SHORTCUT_IDS,
  isNavShortcutId,
  type AppShortcutGroup,
} from "../app-hotkeys";

describe("app hotkeys registry", () => {
  it("declares one nav shortcut per floor nav url", () => {
    const navIds = APP_SHORTCUT_IDS.filter((id) => isNavShortcutId(id));

    expect(navIds).toHaveLength(FLOOR_SUB_URLS.length);
    for (const url of FLOOR_SUB_URLS) {
      expect(APP_HOTKEYS[`nav.${url}`]).toBeDefined();
    }
  });

  it("gives every shortcut a default hotkey and a known group", () => {
    const groups: AppShortcutGroup[] = ["general", "navigation"];

    for (const id of APP_SHORTCUT_IDS) {
      const appHotkey = APP_HOTKEYS[id];

      expect(appHotkey.hotkey).toBeTruthy();
      expect(groups).toContain(appHotkey.meta?.group);
      expect(appHotkey.meta?.name).toBeTruthy();
    }
  });

  it("has unique ids", () => {
    expect(new Set(APP_SHORTCUT_IDS).size).toBe(APP_SHORTCUT_IDS.length);
  });

  it("does not collide with settings panel namespaces", () => {
    for (const id of APP_SHORTCUT_IDS) {
      if (!isNavShortcutId(id)) {
        expect(SETTINGS_PANELS).not.toContain(id);
      }
    }
  });

  it("keeps defaults distinct so no two shortcuts share a binding", () => {
    const defaults = APP_SHORTCUT_IDS.map((id) => APP_HOTKEYS[id].hotkey);

    expect(new Set(defaults).size).toBe(defaults.length);
  });
});
