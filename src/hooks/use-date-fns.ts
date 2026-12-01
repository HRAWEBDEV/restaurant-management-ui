import { useLocale } from "@/internalization/locale-context";
import { getDateFns, type DateFns } from "@/internalization/date-fns";

function useDateFns(): DateFns {
  const { locale } = useLocale();

  return getDateFns(locale);
}

export { useDateFns };
