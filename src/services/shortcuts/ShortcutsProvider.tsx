"use client";

import * as React from "react";
import { detectPlatform, HotkeysProvider } from "@tanstack/react-hotkeys";

import { APP_HOTKEYS } from "./app-hotkeys";
import {
  readStoredCustomHotkeysFromWindow,
  writeStoredCustomHotkeys,
} from "./shortcuts-context";

function ShortcutsProvider({ children }: { children: React.ReactNode }) {
  const [customHotkeys] = React.useState(readStoredCustomHotkeysFromWindow);

  const platform = React.useMemo(
    () => (typeof window === "undefined" ? null : detectPlatform()),
    [],
  );

  const handleCustomHotkeysChange = React.useCallback(
    (nextCustomHotkeys: Parameters<typeof writeStoredCustomHotkeys>[1]) => {
      writeStoredCustomHotkeys(window.localStorage, nextCustomHotkeys);
    },
    [],
  );

  return (
    <HotkeysProvider
      appHotkeys={APP_HOTKEYS}
      customHotkeys={customHotkeys}
      onCustomHotkeysChange={handleCustomHotkeysChange}
      defaultOptions={platform ? { platform } : undefined}
    >
      {children}
    </HotkeysProvider>
  );
}

export { ShortcutsProvider };
