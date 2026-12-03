"use client";

import * as React from "react";

import {
  APPEARANCE_OPTIONS,
  APPEARANCE_STORAGE_KEY,
  AppearanceContext,
  type AppearanceOptionKey,
  type AppearanceOptions,
  type AppearanceSettings,
  type PartialAppearanceSettings,
} from "./appearance-context";

type AppearanceProviderProps = {
  children: React.ReactNode;
  options?: AppearanceOptions;
  storageKey?: string;
};

type LooseAppearanceOption = {
  values: readonly string[];
  default: string;
  apply?: (value: string) => void;
};

function getOptionDefaults(options: AppearanceOptions): AppearanceSettings {
  const defaults = {} as Record<string, string>;

  for (const key of Object.keys(options) as AppearanceOptionKey[]) {
    const option = options[key] as LooseAppearanceOption;

    defaults[key] = option.default;
  }

  return defaults as AppearanceSettings;
}

function getValidStoredSettings(
  storage: Pick<Storage, "getItem"> | null,
  storageKey: string,
  options: AppearanceOptions,
): AppearanceSettings {
  const settings = getOptionDefaults(options);

  if (!storage) {
    return settings;
  }

  let stored: PartialAppearanceSettings | null = null;

  try {
    const raw = storage.getItem(storageKey);

    if (raw) {
      const parsed: unknown = JSON.parse(raw);

      if (parsed && typeof parsed === "object") {
        stored = parsed as PartialAppearanceSettings;
      }
    }
  } catch {
    stored = null;
  }

  if (!stored) {
    return settings;
  }

  for (const key of Object.keys(options) as AppearanceOptionKey[]) {
    const option = options[key] as LooseAppearanceOption;
    const value = (stored as Record<string, unknown>)[key];

    if (typeof value === "string" && option.values.includes(value)) {
      (settings as Record<string, string>)[key] = value;
    }
  }

  return settings;
}

function AppearanceProvider({
  children,
  options = APPEARANCE_OPTIONS,
  storageKey = APPEARANCE_STORAGE_KEY,
}: AppearanceProviderProps) {
  const [settings, setSettings] = React.useState<AppearanceSettings>(() =>
    getValidStoredSettings(
      typeof window === "undefined" ? null : window.localStorage,
      storageKey,
      options,
    ),
  );

  React.useEffect(() => {
    for (const key of Object.keys(options) as AppearanceOptionKey[]) {
      const option = options[key] as LooseAppearanceOption;
      const value = (settings as Record<AppearanceOptionKey, string>)[key];

      option.apply?.(value);
    }

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(settings));
    } catch {
      return;
    }
  }, [options, settings, storageKey]);

  const setPreference = React.useCallback(
    <K extends AppearanceOptionKey>(key: K, value: AppearanceSettings[K]) => {
      if (!(key in options)) {
        return;
      }

      const option = options[key] as LooseAppearanceOption;

      if (!option.values.includes(value)) {
        return;
      }

      setSettings((previous) => ({ ...previous, [key]: value }));
    },
    [options],
  );

  const resetPreferences = React.useCallback(() => {
    setSettings(getOptionDefaults(options));
  }, [options]);

  return (
    <AppearanceContext.Provider value={{ settings, setPreference, resetPreferences }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export type { AppearanceProviderProps };
export { AppearanceProvider };
