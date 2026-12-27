import { createContext, useContext } from "react";

import { OutOfContextError } from "@/utils/out-of-context";

export const APPEARANCE_STORAGE_KEY = "appearance";

export const APPEARANCE_OPTIONS = {
  accent: {
    values: [
      "sky",
      "blue",
      "zinc",
      "red",
      "rose",
      "orange",
      "yellow",
      "green",
      "purple",
    ],
    default: "sky",
    apply: (
      value:
        | "sky"
        | "blue"
        | "zinc"
        | "red"
        | "rose"
        | "orange"
        | "yellow"
        | "green"
        | "purple",
    ) => {
      document.documentElement.dataset.accent = value;
    },
  },
  richHeader: {
    values: ["off", "on"],
    default: "off",
    apply: (value: "off" | "on") => {
      document.documentElement.dataset.richHeader = value;
    },
  },
  contrastMode: {
    values: ["off", "on"],
    default: "off",
    apply: (value: "off" | "on") => {
      document.documentElement.dataset.contrastMode = value;
    },
  },
} as const;

export type AppearanceOptions = typeof APPEARANCE_OPTIONS;

export type AppearanceOptionKey = keyof AppearanceOptions;

export type AppearanceSettings = {
  [K in AppearanceOptionKey]: AppearanceOptions[K]["values"][number];
};

export type PartialAppearanceSettings = Partial<AppearanceSettings>;

type AppearanceContextValue = {
  settings: AppearanceSettings;
  setPreference: <K extends AppearanceOptionKey>(
    key: K,
    value: AppearanceSettings[K],
  ) => void;
  resetPreferences: () => void;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function useAppearance(): AppearanceContextValue {
  const context = useContext(AppearanceContext);

  if (!context) {
    throw new OutOfContextError("useAppearance", "AppearanceProvider");
  }

  return context;
}

export type { AppearanceContextValue };
export { AppearanceContext, useAppearance };
