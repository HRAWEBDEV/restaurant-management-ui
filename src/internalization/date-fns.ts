import * as dateFns from "date-fns";
import { enUS, type Locale as DateFnsLocale } from "date-fns/locale";
import * as dateFnsJalali from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";

import type { Locale } from "./localications";

type DateFns = typeof dateFns & { locale: DateFnsLocale };

const dateFnsObjects: Record<Locale, DateFns> = {
  fa: { ...dateFnsJalali, locale: faIR } as unknown as DateFns,
  en: { ...dateFns, locale: enUS },
};

function getDateFns(locale: Locale): DateFns {
  return dateFnsObjects[locale];
}

export { getDateFns };
export type { DateFns };
