import { faIR } from "date-fns-jalali/locale";
import { enUS, type Locale as DateFnsLocale } from "date-fns/locale";

import type { Locale } from "./localications";

const dateFnsLocales: Record<Locale, DateFnsLocale> = {
  fa: faIR,
  en: enUS,
};

function getDateFnsLocale(locale: Locale): DateFnsLocale {
  return dateFnsLocales[locale];
}

export { getDateFnsLocale };
export type { DateFnsLocale };
