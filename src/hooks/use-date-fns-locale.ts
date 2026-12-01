import { useLocale } from "@/internalization/locale-context";
import {
  getDateFnsLocale,
  type DateFnsLocale,
} from "@/internalization/date-fns-locale";

function useDateFnsLocale(): DateFnsLocale {
  const { locale } = useLocale();

  return getDateFnsLocale(locale);
}

export { useDateFnsLocale };
