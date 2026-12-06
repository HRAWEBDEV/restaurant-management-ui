"use client";

import * as React from "react";

import { Combobox as ComboboxPrimitive } from "@base-ui/react";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { useLocaleSwitch } from "@/hooks/use-locale-switch";
import { useLocale } from "@/internalization/locale-context";
import {
  isActiveLocale,
  localeNames,
  type Locale,
} from "@/internalization/localications";
import { useDictionary } from "@/services/dictionary-context";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

const INTL_CALENDARS = {
  jalali: "persian",
  gregory: "gregory",
} as const;

const LANGUAGE_ITEMS = ComboboxPrimitive.createItems(
  Object.keys(localeNames) as Locale[],
  {
    getValue: (locale) => locale,
    getLabel: (locale) => localeNames[locale].name,
  },
);

function LanguageRegionForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { settings } = useDictionary();
  const { languageRegion } = settings;
  const { activeLocales, locale: activeLocale, selectLocale } =
    useLocaleSwitch();
  const { tag, calendarType, userLocaleTimeZone } = useLocale();

  const inputId = React.useId();

  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  const formatters = React.useMemo(
    () => ({
      date: new Intl.DateTimeFormat(tag, {
        calendar: INTL_CALENDARS[calendarType],
        dateStyle: "full",
      }),
      time: new Intl.DateTimeFormat(tag, {
        calendar: INTL_CALENDARS[calendarType],
        timeStyle: "short",
      }),
    }),
    [tag, calendarType],
  );

  const handleValueChange = (value: Locale | null) => {
    if (value && isActiveLocale(value)) {
      selectLocale(value);
    }
  };

  return (
    <div className={cn("flex flex-col gap-4", className)} {...props}>
      <h2 className="text-lg font-semibold">{languageRegion.title}</h2>
      <div className="flex flex-col gap-2 border-t pt-4">
        <label htmlFor={inputId} className="text-sm">
          {languageRegion.language.label}
        </label>
        <Combobox
          items={LANGUAGE_ITEMS}
          value={activeLocale}
          onValueChange={handleValueChange}
        >
          <ComboboxInput id={inputId} className="w-full" />
          <ComboboxContent>
            <ComboboxList>
              {activeLocales.map((locale) => (
                <ComboboxItem key={locale} value={locale}>
                  {localeNames[locale].name}
                </ComboboxItem>
              ))}
            </ComboboxList>
            <ComboboxEmpty>{languageRegion.language.empty}</ComboboxEmpty>
          </ComboboxContent>
        </Combobox>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm">{languageRegion.timeZone.label}</span>
        <span className="text-sm text-muted-foreground">
          {mounted ? userLocaleTimeZone : null}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm">{languageRegion.date.label}</span>
        <span className="text-sm text-muted-foreground">
          {mounted && now ? formatters.date.format(now) : null}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 border-t pt-4">
        <span className="text-sm">{languageRegion.time.label}</span>
        <span className="text-sm text-muted-foreground">
          {mounted && now ? formatters.time.format(now) : null}
        </span>
      </div>
    </div>
  );
}

export { LanguageRegionForm };
