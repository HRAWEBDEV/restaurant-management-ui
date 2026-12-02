"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";

import {
  SettingsContext,
  type SettingsContextValue,
  type SettingsPanel,
} from "./settings-context";

import { SettingsDialog } from "@/app/[lang]/(panel)/settings/components/SettingsDialog";

type SettingsProviderProps = {
  children: ReactNode;
};

function SettingsProvider({ children }: SettingsProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<SettingsPanel | null>(null);

  const open = useCallback((panel: SettingsPanel) => {
    setActivePanel(panel);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo<SettingsContextValue>(
    () => ({
      isOpen,
      activePanel,
      open,
      close,
      setActivePanel,
    }),
    [isOpen, activePanel, open, close],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
      <SettingsDialog />
    </SettingsContext.Provider>
  );
}

export type { SettingsProviderProps };
export { SettingsProvider };
