"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { CheckIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";

import {
  useAppearance,
  type AppearanceSettings,
} from "../../services/appearance-context";
import { useDictionary } from "@/services/dictionary-context";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

const THEME_TAB_VALUES = ["light", "dark", "system"] as const;

type ThemeTabValue = (typeof THEME_TAB_VALUES)[number];

const THEME_TAB_ICONS: Record<ThemeTabValue, typeof SunIcon> = {
  light: SunIcon,
  dark: MoonIcon,
  system: MonitorIcon,
};

const ACCENT_VALUES: AppearanceSettings["accent"][] = [
  "sky",
  "blue",
  "zinc",
  "red",
  "rose",
  "orange",
  "yellow",
  "green",
  "purple",
];

const ACCENT_SWATCH_BACKGROUND_CLASSES: Record<
  AppearanceSettings["accent"],
  string
> = {
  sky: "bg-[var(--palette-sky)]",
  blue: "bg-[var(--palette-blue)]",
  zinc: "bg-[var(--palette-zinc)]",
  red: "bg-[var(--palette-red)]",
  rose: "bg-[var(--palette-rose)]",
  orange: "bg-[var(--palette-orange)]",
  yellow: "bg-[var(--palette-yellow)]",
  green: "bg-[var(--palette-green)]",
  purple: "bg-[var(--palette-purple)]",
};

const ACCENT_SWATCH_FOREGROUND_CLASSES: Record<
  AppearanceSettings["accent"],
  string
> = {
  sky: "text-[var(--palette-sky-foreground)]",
  blue: "text-[var(--palette-blue-foreground)]",
  zinc: "text-[var(--palette-zinc-foreground)]",
  red: "text-[var(--palette-red-foreground)]",
  rose: "text-[var(--palette-rose-foreground)]",
  orange: "text-[var(--palette-orange-foreground)]",
  yellow: "text-[var(--palette-yellow-foreground)]",
  green: "text-[var(--palette-green-foreground)]",
  purple: "text-[var(--palette-purple-foreground)]",
};

function AppearanceForm({ className, ...props }: React.ComponentProps<"div">) {
  const { shared } = useDictionary();
  const { appearance } = shared;
  const { theme, setTheme } = useTheme();
  const { settings, setPreference } = useAppearance();

  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const value =
    mounted && THEME_TAB_VALUES.includes(theme as ThemeTabValue)
      ? (theme as ThemeTabValue)
      : "system";

  const handleValueChange = (nextValue: unknown) => {
    if (typeof nextValue === "string") {
      setTheme(nextValue);
    }
  };

  const handleRichHeaderChange = (checked: boolean) => {
    setPreference("richHeader", checked ? "on" : "off");
  };

  const handleContrastModeChange = (checked: boolean) => {
    setPreference("contrastMode", checked ? "on" : "off");
  };

  const accentLabels = appearance.options.accent;

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{appearance.title}</h2>
      <Tabs value={value} onValueChange={handleValueChange} className="w-full">
        <TabsList className="w-full">
          {THEME_TAB_VALUES.map((tabValue) => {
            const Icon = THEME_TAB_ICONS[tabValue];

            return (
              <TabsTrigger key={tabValue} value={tabValue}>
                <Icon />
                {appearance.options[tabValue]}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>
      <div className="flex flex-col gap-2 border-t pt-4">
        <span className="text-sm">{accentLabels.label}</span>
        <div
          role="group"
          aria-label={accentLabels.label}
          className="flex items-center gap-2"
        >
          {ACCENT_VALUES.map((accentValue) => {
            const isActive = settings.accent === accentValue;

            return (
              <button
                key={accentValue}
                type="button"
                aria-pressed={isActive}
                aria-label={accentLabels[accentValue]}
                title={accentLabels[accentValue]}
                onClick={() => setPreference("accent", accentValue)}
                className={cn(
                  "flex size-8 items-center justify-center rounded-full border shadow-xs outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  ACCENT_SWATCH_BACKGROUND_CLASSES[accentValue],
                  isActive && "ring-2 ring-ring ring-offset-2 ring-offset-background",
                )}
              >
                {isActive ? (
                  <CheckIcon
                    className={cn(
                      "size-4",
                      ACCENT_SWATCH_FOREGROUND_CLASSES[accentValue],
                    )}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm">{appearance.options.richHeader.label}</span>
        <Switch
          checked={settings.richHeader === "on"}
          onCheckedChange={handleRichHeaderChange}
          aria-label={appearance.options.richHeader.label}
        />
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm">{appearance.options.contrastMode.label}</span>
        <Switch
          checked={settings.contrastMode === "on"}
          onCheckedChange={handleContrastModeChange}
          aria-label={appearance.options.contrastMode.label}
        />
      </div>
    </div>
  );
}

export { AppearanceForm };
