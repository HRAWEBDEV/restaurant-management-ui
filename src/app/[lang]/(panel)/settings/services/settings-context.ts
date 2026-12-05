import { createContext, useContext } from "react";

import { OutOfContextError } from "@/utils/out-of-context";

export const SETTINGS_PANELS = [
  "user",
  "inbox",
  "organization",
  "organizationMembers",
  "workspace",
  "workspaceMembers",
  "appearance",
  "languageRegion",
  "accessibility",
  "privacyVisibility",
  "advanced",
] as const;

export type SettingsPanel = (typeof SETTINGS_PANELS)[number];

type SettingsContextValue = {
  isOpen: boolean;
  activePanel: SettingsPanel | null;
  open: (panel: SettingsPanel) => void;
  close: () => void;
  setActivePanel: (panel: SettingsPanel) => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);

  if (!context) {
    throw new OutOfContextError("useSettings", "SettingsProvider");
  }

  return context;
}

export type { SettingsContextValue };
export { SettingsContext, useSettings };
