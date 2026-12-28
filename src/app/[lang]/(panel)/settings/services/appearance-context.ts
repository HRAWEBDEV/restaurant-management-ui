import { createContext, useContext } from "react";

import { OutOfContextError } from "@/utils/out-of-context";

export const APPEARANCE_STORAGE_KEY = "appearance";

/* Grid color presets (appearance settings): each of the four grid
   colors (header / hover / striped rows / selected row) is either left
   to the theme ("default" — the token's own `color-mix` against
   `--muted` wins) or overridden with a tint mixed from the shared
   palette vars. The apply helpers write the override as an inline
   custom property on <html>, which outranks every `:root`/`.dark`/
   accent/contrast-mode definition in globals.css; "default" removes
   the property again. */
const GRID_COLOR_PRESETS = [
  "default",
  "neutral",
  "sky",
  "blue",
  "red",
  "rose",
  "orange",
  "yellow",
  "green",
  "purple",
] as const;

type GridColorPreset = (typeof GRID_COLOR_PRESETS)[number];

type GridColorProperty =
  | "--table-header-background"
  | "--table-row-striped-background"
  | "--table-row-hover-background"
  | "--table-row-selected-background";

const GRID_TINT_VARIABLES: Record<
  Exclude<GridColorPreset, "default" | "neutral">,
  string
> = {
  sky: "--palette-sky",
  blue: "--palette-blue",
  red: "--palette-red",
  rose: "--palette-rose",
  orange: "--palette-orange",
  yellow: "--palette-yellow",
  green: "--palette-green",
  purple: "--palette-purple",
};

function applyGridColor(
  property: GridColorProperty,
  value: GridColorPreset,
  percents: { neutral: number; tinted: number },
  base: "var(--background)" | "transparent",
): void {
  if (value === "default") {
    document.documentElement.style.removeProperty(property);

    return;
  }

  const source =
    value === "neutral"
      ? "var(--muted)"
      : `var(${GRID_TINT_VARIABLES[value]})`;
  const percent = value === "neutral" ? percents.neutral : percents.tinted;

  document.documentElement.style.setProperty(
    property,
    `color-mix(in oklab, ${source} ${percent}%, ${base})`,
  );
}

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
  gridHeaderColor: {
    values: GRID_COLOR_PRESETS,
    default: "default",
    apply: (value: GridColorPreset) => {
      applyGridColor("--table-header-background", value, {
        neutral: 50,
        tinted: 14,
      }, "var(--background)");
    },
  },
  gridHoverColor: {
    values: GRID_COLOR_PRESETS,
    default: "default",
    apply: (value: GridColorPreset) => {
      applyGridColor("--table-row-hover-background", value, {
        neutral: 50,
        tinted: 18,
      }, "transparent");
    },
  },
  gridStripColor: {
    values: GRID_COLOR_PRESETS,
    default: "default",
    apply: (value: GridColorPreset) => {
      applyGridColor("--table-row-striped-background", value, {
        neutral: 30,
        tinted: 10,
      }, "var(--background)");
    },
  },
  gridSelectedColor: {
    values: GRID_COLOR_PRESETS,
    default: "default",
    apply: (value: GridColorPreset) => {
      applyGridColor("--table-row-selected-background", value, {
        neutral: 45,
        tinted: 15,
      }, "var(--background)");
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
