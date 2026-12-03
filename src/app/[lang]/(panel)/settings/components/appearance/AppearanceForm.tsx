"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";

import { useDictionary } from "@/services/dictionary-context";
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

function AppearanceForm({ className, ...props }: React.ComponentProps<"div">) {
  const { shared } = useDictionary();
  const { appearance } = shared;
  const { theme, setTheme } = useTheme();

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
    </div>
  );
}

export { AppearanceForm };
