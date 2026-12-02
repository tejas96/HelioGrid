import { zoneOffsetMinutes } from './site-sun';
import type { SunDayLine } from './site-sun-bar';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;

/**
 * Calm play (R16): 30 minutes of sun each second, so a day of the tropics plays in about 22 s;
 * under Reduce Motion each hour shows for a second.
 */
const SUN_PER_PLAYED_MS = 1_800;
export const SUN_STEP_MS = 1_000;

/** The moment a play reaches after `elapsedMs` of playing from `startMs`; it stops at sunset. */
export function sunPlayedTo(line: SunDayLine, startMs: number, elapsedMs: number): number {
  return Math.min(line.toMs, startMs + elapsedMs * SUN_PER_PLAYED_MS);
}

/** Under Reduce Motion, play steps to the next whole hour of the site's clock, or to sunset. */
export function sunNextHour(line: SunDayLine, atMs: number, timeZone: string): number {
  const offset = zoneOffsetMinutes(timeZone, atMs) * MS_PER_MINUTE;
  const next = Math.floor((atMs + offset) / MS_PER_HOUR) * MS_PER_HOUR + MS_PER_HOUR - offset;
  return Math.min(line.toMs, next);
}
