"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";

import { useLocale } from "@/internalization/locale-context";
import {
  localeNames,
  locales,
  type Locale,
} from "@/internalization/localications";
import { setLocaleCookie } from "@/utils/locale";

function withLocale(pathname: string, locale: Locale) {
  return `/${locale}${pathname.replace(/^\/[^/]+/, "")}`;
}

type UseLocaleSwitchResult = {
  locale: Locale;
  activeLocales: Locale[];
  selectLocale: (next: Locale) => void;
};

function useLocaleSwitch(): UseLocaleSwitchResult {
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useLocale();

  const activeLocales = locales.filter((value) => localeNames[value].active);

  const selectLocale = useCallback(
    (next: Locale) => {
      if (next === locale) return;

      setLocaleCookie(next);
      router.replace(withLocale(pathname, next));
    },
    [locale, pathname, router],
  );

  return { locale, activeLocales, selectLocale };
}

export { useLocaleSwitch, withLocale };
export type { UseLocaleSwitchResult };
