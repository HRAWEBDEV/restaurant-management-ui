"use client";

import * as React from "react";
import { CalendarIcon, WifiIcon, WifiOffIcon } from "lucide-react";
import { getDateLib, faIRJalali } from "@daypicker/persian";

import { useLocale } from "@/internalization/locale-context";
import { SidebarMenu, SidebarMenuItem } from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";

const CLOCK_INTERVAL_MS = 15_000;

const calendarKeywords = {
  jalali: "persian",
  gregory: "gregory",
} as const;

const emptySubscribe = () => () => {};

function subscribeToConnection(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);

  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export type SidebarStatusLabels = {
  online: string;
  offline: string;
  calendar: string;
};

export type SidebarStatusProps = {
  labels: SidebarStatusLabels;
};

export function SidebarStatus({ labels }: SidebarStatusProps) {
  const { tag, calendarType } = useLocale();

  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const isOnline = React.useSyncExternalStore(
    subscribeToConnection,
    () => navigator.onLine,
    () => null,
  );

  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const interval = window.setInterval(
      () => setNow(new Date()),
      CLOCK_INTERVAL_MS,
    );

    return () => window.clearInterval(interval);
  }, []);

  const timeFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat(tag, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        calendar: calendarKeywords[calendarType],
      }),
    [tag, calendarType],
  );

  const dateFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat(tag, {
        weekday: "long",
        day: "numeric",
        month: "long",
        calendar: calendarKeywords[calendarType],
      }),
    [tag, calendarType],
  );

  const isOffline = isOnline === false;
  const isJalali = calendarType === "jalali";

  const jalaliDateLib = React.useMemo(
    () => (isJalali ? getDateLib() : undefined),
    [isJalali],
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex" />}>
              {isOffline ? (
                <WifiOffIcon className="size-4 shrink-0 animate-pulse text-destructive" />
              ) : (
                <WifiIcon className="size-4 shrink-0 text-success" />
              )}
            </TooltipTrigger>
            <TooltipContent>
              {isOffline ? labels.offline : labels.online}
            </TooltipContent>
          </Tooltip>
          {mounted ? (
            <div className="ms-auto flex items-baseline gap-1.5 tabular-nums group-data-[collapsible=icon]:hidden">
              <span className="text-muted-foreground">
                {dateFormatter.format(now)}
              </span>
              <span className="text-muted-foreground/60">·</span>
              <span className="font-medium text-sidebar-foreground">
                {timeFormatter.format(now)}
              </span>
            </div>
          ) : (
            <span className="ms-auto h-3 w-24 animate-pulse rounded-sm bg-muted group-data-[collapsible=icon]:hidden" />
          )}
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={labels.calendar}
                  className="text-muted-foreground hover:text-sidebar-foreground group-data-[collapsible=icon]:hidden"
                />
              }
            >
              <CalendarIcon className="size-3.5" />
            </PopoverTrigger>
            <PopoverContent align="end" className="w-auto p-0">
              <Calendar
                mode="single"
                captionLayout="dropdown"
                locale={isJalali ? faIRJalali : undefined}
                dir={isJalali ? "rtl" : undefined}
                numerals={isJalali ? "arabext" : undefined}
                dateLib={jalaliDateLib}
              />
            </PopoverContent>
          </Popover>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
