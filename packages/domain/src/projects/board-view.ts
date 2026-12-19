import type { CalendarDate } from '../format/holidays';
import { calendarDayAfter } from '../format/zone';

/** How long the handed-over stop looks back — the server counts it, the stop says it. */
const HANDED_OVER_RECENT_DAYS = 30;

/** The first company day the handed-over stop looks back to from `today`. */
export function handedOverSince(today: CalendarDate): CalendarDate {
  return calendarDayAfter(today, -HANDED_OVER_RECENT_DAYS);
}
