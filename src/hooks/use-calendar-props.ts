import { useMemo } from "react";

import { useLocale } from "@/internalization/locale-context";
import { getCalendarProps, type CalendarProps } from "@/utils/calendar-props";

function useCalendarProps(): CalendarProps {
  const { locale } = useLocale();

  return useMemo(() => getCalendarProps(locale), [locale]);
}

export { useCalendarProps };
