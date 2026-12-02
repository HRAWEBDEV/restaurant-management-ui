"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "cn";

const emptySubscribe = () => () => {};

const themeOptions = [
  { value: "light", icon: SunIcon, iconClassName: "text-orange-500" },
  { value: "dark", icon: MoonIcon, iconClassName: "text-purple-500" },
  { value: "system", icon: MonitorIcon, iconClassName: "" },
] as const;

export type ThemeOption = (typeof themeOptions)[number]["value"];

export type ThemeControllerLabels = Record<ThemeOption, string> & {
  label: string;
};

export type ThemeControllerProps = {
  labels: ThemeControllerLabels;
};

export function ThemeController({ labels }: ThemeControllerProps) {
  const { theme, setTheme } = useTheme();

  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const activeOption =
    themeOptions.find((option) => option.value === theme) ??
    themeOptions[themeOptions.length - 1];
  const ActiveIcon = mounted ? activeOption.icon : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="rounded-full"
            aria-label={labels.label}
            title={labels.label}
          />
        }
      >
        {ActiveIcon ? (
          <ActiveIcon
            className={cn("size-5 text-orange-500", activeOption.iconClassName)}
          />
        ) : (
          <span className="size-5" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-28">
        {themeOptions.map(({ value, icon: Icon }) => (
          <DropdownMenuItem
            className="min-h-9"
            key={value}
            aria-label={labels[value]}
            data-active={value === activeOption.value || undefined}
            onClick={() => setTheme(value)}
          >
            <Icon className="text-muted-foreground size-5" />
            {labels[value]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { themeOptions };
