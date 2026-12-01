import { faIRJalali, getDateLib } from '@daypicker/persian'
import type { PropsBase } from 'react-day-picker'

import { localeNames, type Locale } from '../internalization/localications'

const jalaliDateLib = getDateLib()

type CalendarProps = Omit<PropsBase, "mode" | "required">

function getCalendarProps(locale: Locale): CalendarProps {
  const { calendarType } = localeNames[locale]

  if (calendarType === 'jalali') {
    return {
      locale: faIRJalali,
      dir: 'rtl',
      numerals: 'arabext',
      dateLib: jalaliDateLib,
    }
  }

  return {}
}

export { getCalendarProps }
export type { CalendarProps }
