import { faIRJalali, getDateLib } from "@daypicker/persian";
import type { PropsBase } from "react-day-picker";

import { localeNames, type Locale } from "../internalization/localications";

const jalaliDateLib = getDateLib({
  locale: faIRJalali,
  numerals: "arabext",
});

const formatShortMonthDropdown = (month: Date): string =>
  jalaliDateLib.format(month, "LLL");

type CalendarProps = Omit<PropsBase, "mode" | "required">;

function getCalendarProps(locale: Locale): CalendarProps {
  const { calendarType } = localeNames[locale];

  if (calendarType === "jalali") {
    return {
      locale: faIRJalali,
      dir: "rtl",
      numerals: "arabext",
      dateLib: jalaliDateLib,
      formatters: { formatMonthDropdown: formatShortMonthDropdown },
      modifiers: { friday: { dayOfWeek: [5] } },
      modifiersClassNames: { friday: "text-destructive bg-destructive/10" },
    };
  }

  return {};
}

export { getCalendarProps };
export type { CalendarProps };
