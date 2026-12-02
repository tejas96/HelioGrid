import type { Coordinate } from '../format/areas';
import {
  type CalendarDay,
  type SunDay,
  type SunDayLight,
  siteDayOf,
  siteMidnightMs,
  sunChipDay,
  sunDayChips,
  sunDayLightOf,
  sunSpanOf,
} from './site-sun';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

/**
 * The time strip's pick (`T-M05-002`, part g): the day picked from its chips and the moment on its
 * day line, kept on the line; as it opens, as it opens again, on another day, and slid. The pick
 * is the moment's, never stored.
 */

/** The day picked and the moment on it. */
export interface SunPick {
  readonly day: SunDay;
  readonly atMs: number;
}

/** The middle of a day of the site's clock: where a pick lands when the sun stays down. */
const middayOf = (timeZone: string, on: CalendarDay) =>
  siteMidnightMs(timeZone, on) + MS_PER_DAY / 2;

/** A moment kept on the day's line: on it, or at its nearer end. */
function onLine(atMs: number, light: SunDayLight, timeZone: string, on: CalendarDay): number {
  const span = sunSpanOf(light);
  if (span === null) return middayOf(timeZone, on);
  return Math.min(span.toMs, Math.max(span.fromMs, atMs));
}

/**
 * The bar as it opens: today, at the site's now — or, before sunrise and after sunset, at the
 * middle of today's sun.
 */
export function sunPickOpened(place: Coordinate, timeZone: string, nowMs: number): SunPick {
  const today = siteDayOf(timeZone, nowMs);
  const light = sunDayLightOf(place, timeZone, today);
  const span = sunSpanOf(light);
  const inside = span !== null && nowMs >= span.fromMs && nowMs <= span.toMs;
  const atMs = span === null ? middayOf(timeZone, today) : (span.fromMs + span.toMs) / 2;
  return { day: 'today', atMs: inside ? nowMs : Math.round(atMs) };
}

/** A day's chip at a clock time — so long after its midnight — kept within its sun. */
function pickOn(
  day: SunDay,
  on: CalendarDay,
  intoDayMs: number,
  place: Coordinate,
  timeZone: string,
): SunPick {
  const light = sunDayLightOf(place, timeZone, on);
  return { day, atMs: onLine(siteMidnightMs(timeZone, on) + intoDayMs, light, timeZone, on) };
}

/**
 * The strip opened again (B1): on the pick the person made — its day as the chips name it now, so
 * Today moves on past midnight, at the clock time it was left at — so a close, or a change of
 * view, loses neither; with none kept, as it first opens.
 */
export function sunPickReopened(
  kept: SunPick | null,
  place: Coordinate,
  timeZone: string,
  nowMs: number,
): SunPick {
  const to =
    kept === null
      ? null
      : sunChipDay(sunDayChips(place.latitude, siteDayOf(timeZone, nowMs)), kept.day);
  if (kept === null || to === null) return sunPickOpened(place, timeZone, nowMs);
  const intoDay = kept.atMs - siteMidnightMs(timeZone, siteDayOf(timeZone, kept.atMs));
  return pickOn(kept.day, to, intoDay, place, timeZone);
}

/** Another day chip: the same clock time on that day, kept within its sun. */
export function sunPickDay(
  pick: SunPick,
  day: SunDay,
  place: Coordinate,
  timeZone: string,
  nowMs: number,
): SunPick {
  const chips = sunDayChips(place.latitude, siteDayOf(timeZone, nowMs));
  const from = sunChipDay(chips, pick.day);
  const to = sunChipDay(chips, day);
  if (to === null) return pick;
  const intoDay = from === null ? MS_PER_DAY / 2 : pick.atMs - siteMidnightMs(timeZone, from);
  return pickOn(day, to, intoDay, place, timeZone);
}

/**
 * The handle moved to `minutes` after sunrise, kept on the line. It moves a minute a step and a
 * day is seldom a whole count of minutes long, so its last step is the line's end: sunset.
 */
export function sunPickSlid(
  pick: SunPick,
  line: { readonly fromMs: number; readonly toMs: number; readonly spanMinutes: number },
  minutes: number,
): SunPick {
  if (minutes >= Math.floor(line.spanMinutes)) return { ...pick, atMs: line.toMs };
  return { ...pick, atMs: Math.max(line.fromMs, line.fromMs + minutes * MS_PER_MINUTE) };
}
