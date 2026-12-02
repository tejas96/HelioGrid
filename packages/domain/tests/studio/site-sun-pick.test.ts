import { describe, expect, it } from 'vitest';
import { localMinutes } from '../../src/format/zone';
import { calendarDayIso, calendarDayOfIso, siteDayOf } from '../../src/studio/site-sun';
import { sunBarViewOf } from '../../src/studio/site-sun-bar';
import {
  type SunPick,
  sunPickDate,
  sunPickDay,
  sunPickOnLine,
  sunPickOpened,
  sunPickReopened,
} from '../../src/studio/site-sun-pick';

/**
 * A date of the person's own (P3, board frame 6): the date chip's day. It keeps the clock time as a
 * chip's day does; a date that is a chip's own day lights that chip; the chips' days stay as ghosts.
 */

const SANGLI = { latitude: 16.85, longitude: 74.58 };
const TROMSO = { latitude: 69.65, longitude: 18.96 };
const KOLKATA = 'Asia/Kolkata';
/** 26 Nov 2026, 12:00 in India. */
const NOW = Date.UTC(2026, 10, 26, 6, 30);
/** Today at 14:10 in India. */
const AT_1410: SunPick = { day: 'today', atMs: Date.UTC(2026, 10, 26, 8, 40) };
const FEB_14 = { year: 2027, month: 2, day: 14 };
const clockIn = (timeZone: string, atMs: number) => {
  const minutes = localMinutes(atMs, timeZone);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
};

describe('a date of the person’s own', () => {
  it('is the date chip’s day, at the clock time the strip was at', () => {
    const made = sunPickDate(AT_1410, FEB_14, SANGLI, KOLKATA, NOW);
    expect(made).toMatchObject({ day: 'date', on: FEB_14 });
    expect(clockIn(KOLKATA, made.atMs)).toBe('14:10');
    const view = sunBarViewOf(made, SANGLI, KOLKATA, NOW);
    expect([view.day, view.date]).toEqual(['date', FEB_14]);
    // Sangli in mid February: the sun rises a little before 7:00 and sets near 18:30.
    const { rise, set } = view.line ?? { rise: { hhmm: '' }, set: { hhmm: '' } };
    expect(rise.hhmm > '06:45' && rise.hhmm < '07:10').toBe(true);
    expect(set.hhmm > '18:20' && set.hhmm < '18:45').toBe(true);
    expect(view.line?.at.hhmm).toBe('14:10');
  });

  it.each([
    ['21 Dec, the winter day', { year: 2026, month: 12, day: 21 }, 'winter'],
    ['21 Jun, the summer day', { year: 2026, month: 6, day: 21 }, 'summer'],
    ['20 Mar, the equinox', { year: 2026, month: 3, day: 20 }, 'equinox'],
    ['today’s own date', { year: 2026, month: 11, day: 26 }, 'today'],
    [
      'the winter day of another year: a date of their own',
      { year: 2027, month: 12, day: 21 },
      'date',
    ],
    ['the day after the winter day', { year: 2026, month: 12, day: 22 }, 'date'],
  ] as const)('%s lights its own chip', (_, on, chip) => {
    const made = sunPickDate(AT_1410, on, SANGLI, KOLKATA, NOW);
    expect(made.day).toBe(chip);
    expect(sunBarViewOf(made, SANGLI, KOLKATA, NOW).date).toEqual(on);
    expect(clockIn(KOLKATA, made.atMs)).toBe('14:10');
  });

  it('from a date back to a chip, and to another date, the clock time stays', () => {
    const made = sunPickDate(AT_1410, FEB_14, SANGLI, KOLKATA, NOW);
    const summer = sunPickDay(made, 'summer', SANGLI, KOLKATA, NOW);
    expect([summer.day, clockIn(KOLKATA, summer.atMs)]).toEqual(['summer', '14:10']);
    const other = sunPickDate(made, { year: 2027, month: 8, day: 1 }, SANGLI, KOLKATA, NOW);
    expect([other.day, clockIn(KOLKATA, other.atMs)]).toEqual(['date', '14:10']);
  });

  it('a clock time after that date’s sunset lands on its sunset', () => {
    // Summer at 19:00, when the February sun has set.
    const late: SunPick = { day: 'summer', atMs: Date.UTC(2026, 5, 21, 13, 30) };
    const made = sunPickDate(late, FEB_14, SANGLI, KOLKATA, NOW);
    const view = sunBarViewOf(made, SANGLI, KOLKATA, NOW);
    expect(view.line?.minutes).toBe(view.line?.spanMinutes);
  });

  it('the chips’ days stay as ghosts: every one that is not the date itself', () => {
    const made = sunPickDate(AT_1410, FEB_14, SANGLI, KOLKATA, NOW);
    const view = sunBarViewOf(made, SANGLI, KOLKATA, NOW);
    expect(view.ghosts.map((ghost) => ghost.day)).toEqual(['winter', 'summer', 'equinox', 'today']);
    expect(view.chips.map((chip) => chip.key)).toEqual(['winter', 'summer', 'equinox', 'today']);
  });

  it('a date the sun stays down (Tromsø, 1 Jan): no line, and the date stays picked', () => {
    const jan1 = { year: 2027, month: 1, day: 1 };
    const made = sunPickDate(AT_1410, jan1, TROMSO, 'Europe/Oslo', NOW);
    const view = sunBarViewOf(made, TROMSO, 'Europe/Oslo', NOW);
    expect([view.day, view.date, view.line, view.light]).toEqual([
      'date',
      jan1,
      null,
      'polar_night',
    ]);
  });

  it('kept past a close, it opens again on that date at its clock time, whatever today is', () => {
    const made = sunPickDate(AT_1410, FEB_14, SANGLI, KOLKATA, NOW);
    const kept = { pick: made, nowMs: NOW };
    expect(sunPickReopened(kept, SANGLI, KOLKATA, NOW + 3 * 86_400_000)).toEqual(made);
  });
});

/**
 * The strip opened again (B1): the pick the person made is kept — its day as the chips name it
 * now, at the clock time it was left at, counted from its own day's midnight.
 */
describe('the strip opened again', () => {
  const REYKJAVIK = { latitude: 64.15, longitude: -21.94 };
  const ICELAND = 'Atlantic/Reykjavik';
  const SUMMER_NOW = Date.UTC(2026, 5, 21, 12);

  it('with no pick kept, it opens on today at the site’s now', () => {
    expect(sunPickReopened(null, SANGLI, KOLKATA, NOW)).toEqual(
      sunPickOpened(SANGLI, KOLKATA, NOW),
    );
  });

  it('a chip’s pick is kept: its day, at its clock time', () => {
    const made = sunPickDay(AT_1410, 'winter', SANGLI, KOLKATA, NOW);
    expect(sunPickReopened({ pick: made, nowMs: NOW }, SANGLI, KOLKATA, NOW)).toEqual(made);
  });

  it('a pick of Today kept past midnight opens on the new today, at the same clock time', () => {
    const nextDay = NOW + 86_400_000;
    const again = sunPickReopened({ pick: AT_1410, nowMs: NOW }, SANGLI, KOLKATA, nextDay);
    expect(again.day).toBe('today');
    expect(siteDayOf(KOLKATA, again.atMs)).toEqual({ year: 2026, month: 11, day: 27 });
    expect(clockIn(KOLKATA, again.atMs)).toBe('14:10');
  });

  it('a pick left at sunset opens again at sunset', () => {
    const line = sunBarViewOf(AT_1410, SANGLI, KOLKATA, NOW).line;
    const atSunset: SunPick = { day: 'today', atMs: line?.toMs ?? 0 };
    const again = sunPickReopened({ pick: atSunset, nowMs: NOW }, SANGLI, KOLKATA, NOW);
    expect(again.atMs).toBe(line?.toMs);
  });

  it('a sunset after midnight (Reykjavik in June): a pick left at the line’s end opens there again', () => {
    const june: SunPick = { day: 'summer', atMs: Date.UTC(2026, 5, 21, 12) };
    const line = sunBarViewOf(june, REYKJAVIK, ICELAND, SUMMER_NOW).line;
    if (line === null) throw new Error('no line');
    // The sun sets after the calendar day's own midnight: the line's end is on the next date.
    expect(siteDayOf(ICELAND, line.toMs).day).toBe(22);
    const atEnd: SunPick = { day: 'summer', atMs: line.toMs };
    const again = sunPickReopened(
      { pick: atEnd, nowMs: SUMMER_NOW },
      REYKJAVIK,
      ICELAND,
      SUMMER_NOW,
    );
    expect(again.atMs).toBe(line.toMs);
  });

  it('the midnight sun (Tromsø in June): a pick left at the day’s end opens there again', () => {
    const june: SunPick = { day: 'summer', atMs: Date.UTC(2026, 5, 21, 10) };
    const line = sunBarViewOf(june, TROMSO, 'Europe/Oslo', SUMMER_NOW).line;
    if (line === null) throw new Error('no line');
    const atEnd: SunPick = { day: 'summer', atMs: line.toMs };
    const again = sunPickReopened(
      { pick: atEnd, nowMs: SUMMER_NOW },
      TROMSO,
      'Europe/Oslo',
      SUMMER_NOW,
    );
    expect(again.atMs).toBe(line.toMs);
  });
});

/**
 * The site's clock becomes known under an open pick (R21): the pick stays the instant it was, if
 * that instant lies on its day's line by the new clock; else it comes onto the line.
 */
describe('the pick as the site’s own clock becomes known', () => {
  it('the same clock: nothing changes', () => {
    expect(sunPickOnLine(AT_1410, SANGLI, KOLKATA, NOW)).toBe(AT_1410);
  });

  it('a clock whose today is another date: an instant off that day’s line comes to its nearer end', () => {
    // 17:40 in India on 26 Nov is 02:10 on 27 Nov by a clock 14 hours east of Greenwich.
    const evening: SunPick = { day: 'today', atMs: Date.UTC(2026, 10, 26, 12, 10) };
    const far = 'Pacific/Kiritimati';
    const moved = sunPickOnLine(evening, SANGLI, far, evening.atMs);
    const view = sunBarViewOf(moved, SANGLI, far, evening.atMs);
    expect(view.line?.minutes).toBe(0);
    expect(view.sun).not.toBeNull();
  });
});

describe('a calendar day as a date field writes it', () => {
  it.each([
    ['2027-02-14', { year: 2027, month: 2, day: 14 }],
    ['2026-12-01', { year: 2026, month: 12, day: 1 }],
  ])('%s reads as its day, and writes back the same', (iso, on) => {
    expect(calendarDayOfIso(iso)).toEqual(on);
    expect(calendarDayIso(on)).toBe(iso);
  });

  it.each(['', '2027-02', 'tomorrow', '2027-13-01', '2027-02-30', '2027-00-10'])(
    '“%s” is no day',
    (text) => {
      expect(calendarDayOfIso(text)).toBeNull();
    },
  );
});
