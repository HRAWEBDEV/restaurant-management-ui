"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FaGlobe } from "react-icons/fa";
import { useLocaleSwitch } from "@/hooks/use-locale-switch";
import { localeNames } from "@/internalization/localications";

export type LocaleControllerLabels = {
  label: string;
};

export type LocaleControllerProps = {
  labels: LocaleControllerLabels;
};

export function LocaleController({ labels }: LocaleControllerProps) {
  const { locale, activeLocales, selectLocale } = useLocaleSwitch();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="lg"
            className="rounded-full relative"
            aria-label={labels.label}
            title={labels.label}
          />
        }
      >
        <FaGlobe className="text-muted-foreground size-5" />
        <Badge
          variant="secondary"
          className="text-xs size-6 absolute top-0 -inset-e-1"
        >
          {localeNames[locale].shortName}
        </Badge>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-28">
        {activeLocales.map((value) => (
          <DropdownMenuItem
            className="min-h-9"
            key={value}
            aria-label={localeNames[value].name}
            data-active={value === locale || undefined}
            onClick={() => selectLocale(value)}
          >
            {localeNames[value].name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
