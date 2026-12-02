import { describe, expect, it } from 'vitest';
import { localMinutes } from '../../src/format/zone';
import { SUN_HORIZON_DEG } from '../../src/studio/site-sun';
import { sunBarViewOf } from '../../src/studio/site-sun-bar';
import { sunPickDay } from '../../src/studio/site-sun-pick';
import { sunNextHour, sunPlayedTo } from '../../src/studio/site-sun-play';
import { sceneLightOf, sceneSkyOf } from '../../src/studio/sun-light';

/**
 * The one horizon (B4, B9): the day line's ends, the sun's disc, where it stands and the scene's
 * light count the sun up from the same height; and the play along the line.
 */

const SANGLI = { latitude: 16.85, longitude: 74.58 };
const KOLKATA = 'Asia/Kolkata';
/** 26 Nov 2026, 12:00 in India. */
const NOON_IN_INDIA = Date.UTC(2026, 10, 26, 6, 30);
const clockIn = (timeZone: string, atMs: number) => {
  const minutes = localMinutes(atMs, timeZone);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
};

describe('one horizon for the line, the sun, the path and the light (B4, B9)', () => {
  const today = sunBarViewOf({ day: 'today', atMs: NOON_IN_INDIA }, SANGLI, KOLKATA, NOON_IN_INDIA);
  const line = today.line;
  if (line === null) throw new Error('no line');

  it.each([
    ['sunrise', line.fromMs, 'e'],
    ['sunset', line.toMs, 'w'],
  ])(
    'at %s, the end of the line, the sun is up: a disc on the horizon, where it stands, its low light',
    (_, atMs, point) => {
      const view = sunBarViewOf({ day: 'today', atMs }, SANGLI, KOLKATA, NOON_IN_INDIA);
      expect(view.sun).toEqual(view.trueSun);
      expect(view.sun?.elevationDegrees).toBeGreaterThan(SUN_HORIZON_DEG);
      expect(view.sun?.elevationDegrees).toBeLessThan(SUN_HORIZON_DEG + 0.01);
      // The label reads whole degrees, and a sun on the horizon stands 0° up, never under it.
      expect(view.stands?.point.includes(point)).toBe(true);
      expect(view.stands?.upDegrees).toBe(0);
      expect(view.stands?.azimuthDegrees).toBe(Math.round(view.sun?.azimuthDegrees ?? 0));
      // The low sun's light, not the set glow; its shadows have faded out, with no jump.
      const light = sceneLightOf(view.trueSun.elevationDegrees);
      expect(light.sun).toBeCloseTo(0.46, 2);
      expect(light.shade).toBe(0);
      expect(sceneSkyOf(view.trueSun.elevationDegrees).from).toBe('dawn');
    },
  );

  it('the path runs the whole line: its first point is sunrise and its last is sunset', () => {
    expect(today.path[0]?.atMs).toBe(line.fromMs);
    expect(today.path[today.path.length - 1]?.atMs).toBe(line.toMs);
  });

  it('a day picked at a clock time after its sunset lands on its sunset, lit, not in the dark (B9)', () => {
    const summer = sunBarViewOf(
      { day: 'summer', atMs: Date.UTC(2026, 5, 21, 3, 30) },
      SANGLI,
      KOLKATA,
      NOON_IN_INDIA,
    );
    const late = { day: 'summer' as const, atMs: summer.line?.toMs ?? 0 };
    const winter = sunPickDay(late, 'winter', SANGLI, KOLKATA, NOON_IN_INDIA);
    const view = sunBarViewOf(winter, SANGLI, KOLKATA, NOON_IN_INDIA);
    expect(view.line?.minutes).toBe(view.line?.spanMinutes);
    expect(view.sun).not.toBeNull();
    expect(sceneLightOf(view.trueSun.elevationDegrees).sun).toBeGreaterThan(0.4);
  });

  it('by day, the true sun is the disc’s', () => {
    expect(today.trueSun).toEqual(today.sun);
  });

  it('a moment off the line — the clock changed under an open pick — has no disc', () => {
    const view = sunBarViewOf(
      { day: 'today', atMs: line.toMs + 3_600_000 },
      SANGLI,
      KOLKATA,
      NOON_IN_INDIA,
    );
    expect(view.sun).toBeNull();
    expect(view.stands).toBeNull();
  });
});

describe('play', () => {
  const pick = { day: 'winter' as const, atMs: Date.UTC(2026, 11, 21, 3, 30) };
  const line = sunBarViewOf(pick, SANGLI, KOLKATA, NOON_IN_INDIA).line;
  if (line === null) throw new Error('no line');

  // Calm play (R16): 30 minutes of sun each second, whatever the day's length.
  it.each([
    ['at the start', 0, line.fromMs],
    ['one second: half an hour of sun', 1_000, line.fromMs + 30 * 60_000],
    ['ten seconds: five hours', 10_000, line.fromMs + 5 * 3_600_000],
    ['past sunset: it stops there', 60_000, line.toMs],
  ])('%s', (_, elapsed, expected) => {
    expect(sunPlayedTo(line, line.fromMs, elapsed)).toBe(expected);
  });

  it('Sangli’s winter day, sunrise to sunset, plays in 22 to 23 s (Q-S27)', () => {
    const seconds = (line.toMs - line.fromMs) / (30 * 60_000);
    expect(seconds).toBeGreaterThan(21);
    expect(seconds).toBeLessThan(23);
    expect(sunPlayedTo(line, line.fromMs, seconds * 1_000 - 1)).toBeLessThan(line.toMs);
  });

  it('Reduce Motion steps to the next whole hour on India’s clock, then stops at sunset', () => {
    const tenPastNine = Date.UTC(2026, 11, 21, 3, 40);
    expect(clockIn(KOLKATA, sunNextHour(line, tenPastNine, KOLKATA))).toBe('10:00');
    expect(sunNextHour(line, line.toMs - 1, KOLKATA)).toBe(line.toMs);
  });
});
