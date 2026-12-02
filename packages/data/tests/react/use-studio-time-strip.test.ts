// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { readSiteInPlace } from '../../src/react/site-readers';
import { box, opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { stored } from './studio-document-origin';
import { origin, SANGLI, settle } from './studio-origin';

/**
 * One time strip for the 3D view and LiDAR (B1, board frame 13): the day and the time the person
 * picked stay through a change of view, and through a close and an open; closed, the scene is lit
 * by now.
 */
describe('the day and the time picked are kept (B1)', () => {
  /** LiDAR can open: the site has a scan, and the roof stands where the person put it. */
  async function withAScan() {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace();
    const view = await opened();
    act(() => view.result.current.moves.see('3d'));
    return view;
  }
  const picked = (view: Awaited<ReturnType<typeof withAScan>>) => {
    const bar = view.result.current.sunBar.view;
    return bar === null ? null : [bar.day, Math.round(bar.line?.minutes ?? -1)];
  };

  it('from the 3D view to LiDAR and back, the strip open: the same day, the same time', async () => {
    const view = await withAScan();
    act(() => view.result.current.moves.openSun());
    act(() => view.result.current.moves.pickSunDay('winter'));
    act(() => view.result.current.moves.slideSun(125));
    act(() => view.result.current.lidar.moves.toggle(false));
    await settle();
    expect(view.result.current.lidar.view.on).toBe(true);
    expect(picked(view)).toEqual(['winter', 125]);
    // LiDAR did not open the strip, so it does not close it.
    act(() => view.result.current.lidar.moves.toggle(false));
    await settle();
    expect(view.result.current.lidar.view.on).toBe(false);
    expect(picked(view)).toEqual(['winter', 125]);
  });

  it.each([
    ['a wide screen, where LiDAR opens the strip', false],
    ['a phone, where the Sun tool opens it', true],
  ])(
    'set a time, close the sun, turn LiDAR on, on %s: the time is the one set, not now (B1’s own steps)',
    async (_, phone) => {
      const view = await withAScan();
      act(() => view.result.current.moves.openSun());
      act(() => view.result.current.moves.pickSunDay('summer'));
      act(() => view.result.current.moves.slideSun(371));
      act(() => view.result.current.moves.closeSun());
      expect(view.result.current.sunBar.view).toBeNull();
      act(() => view.result.current.lidar.moves.toggle(phone));
      await settle();
      if (phone) act(() => view.result.current.moves.openSun());
      await waitFor(() => expect(picked(view)).toEqual(['summer', 371]));
    },
  );

  it('closed, the scene is lit by now again, whatever was picked', async () => {
    const view = await withAScan();
    const now = view.result.current.light;
    act(() => view.result.current.moves.openSun());
    act(() => view.result.current.moves.pickSunDay('winter'));
    act(() => view.result.current.moves.slideSun(0));
    expect(view.result.current.light).not.toEqual(now);
    act(() => view.result.current.moves.closeSun());
    expect(view.result.current.light).toEqual(now);
  });

  it('a strip the person changed nothing on is not kept: opened again later, it shows that later now', async () => {
    const view = await withAScan();
    const clock = vi.spyOn(Date, 'now');
    try {
      // 26 Nov 2026, 10:00 then 14:00 in India.
      clock.mockReturnValue(Date.UTC(2026, 10, 26, 4, 30));
      act(() => view.result.current.moves.openSun());
      expect(view.result.current.sunBar.view?.line?.at.hhmm).toBe('10:00');
      act(() => view.result.current.moves.closeSun());
      clock.mockReturnValue(Date.UTC(2026, 10, 26, 8, 30));
      act(() => view.result.current.moves.openSun());
      expect(view.result.current.sunBar.view?.line?.at.hhmm).toBe('14:00');
    } finally {
      clock.mockRestore();
    }
  });

  it('the top view closes the strip and keeps the pick for the next opening', async () => {
    const view = await withAScan();
    act(() => view.result.current.moves.openSun());
    act(() => view.result.current.moves.pickSunDay('equinox'));
    act(() => view.result.current.moves.see('top'));
    expect(view.result.current.sunBar.view).toBeNull();
    act(() => view.result.current.moves.see('3d'));
    act(() => view.result.current.moves.openSun());
    expect(view.result.current.sunBar.view?.day).toBe('equinox');
  });

  it('a play is the person’s change too, and it never plays on behind a closed strip', async () => {
    const view = await withAScan();
    act(() => view.result.current.moves.openSun());
    act(() => view.result.current.moves.slideSun(0));
    act(() => view.result.current.moves.playSun(false));
    await waitFor(() =>
      expect(view.result.current.sunBar.view?.line?.minutes ?? 0).toBeGreaterThan(0),
    );
    act(() => view.result.current.moves.closeSun());
    act(() => view.result.current.moves.openSun());
    expect(view.result.current.sunBar.playing).toBe(false);
    expect(view.result.current.sunBar.view?.line?.minutes ?? 0).toBeGreaterThan(0);
  });
});

/**
 * The strip's shade line (board frame 3, P1, P2): the shade of one roof on the day picked, by the
 * one shade model the chart reads; the roof is the one whose sheet was opened last, else the first.
 */
describe('the shade line of the time strip', () => {
  const second = {
    ...TRACED,
    id: '01a50000-0000-7000-8000-000000000913',
    corners: box(-14, 0, -4, 8),
  };
  async function twoRoofs() {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace(TRACED.id, second.id);
    const view = await opened(true, scanned(), readSiteInPlace, TRACED, [second]);
    act(() => view.result.current.moves.see('3d'));
    act(() => view.result.current.moves.openSun());
    return view;
  }
  type Stretch = { readonly from: { hhmm: string }; readonly to: { hhmm: string } };
  /** Whether every stretch of `inner` lies inside one of `outer`, by the clock. */
  const within = (inner: readonly Stretch[], outer: readonly Stretch[]) =>
    inner.every((one) =>
      outer.some((all) => all.from.hhmm <= one.from.hhmm && one.to.hhmm <= all.to.hhmm),
    );
  /** The line's shade for the roof it reads, and that roof's chart's on 21 December (its middle's). */
  const shadeOf = (view: Awaited<ReturnType<typeof twoRoofs>>, roof: number) => {
    const shade = view.result.current.sunShade;
    if (shade.kind !== 'known') throw new Error(`the shade is ${shade.kind}`);
    const december = view.result.current.site
      .sunChartOf(roof)
      ?.days.find((day) => day.key === 'december');
    return { shade, middle: december?.shade ?? [] };
  };

  it('is read over the whole roof — the part in shade holds the chart’s shade at the middle, all of it lies inside — and follows the day picked', async () => {
    const view = await twoRoofs();
    act(() => view.result.current.moves.pickSunDay('winter'));
    await waitFor(() => expect(view.result.current.sunShade.kind).toBe('known'));
    const { shade, middle } = shadeOf(view, 0);
    expect(within(middle, shade.part)).toBe(true);
    expect(within(shade.whole, middle)).toBe(true);
    expect(within(shade.whole, shade.part)).toBe(true);
    const winter = view.result.current.sunShade;
    act(() => view.result.current.moves.pickSunDay('summer'));
    expect(view.result.current.sunShade).not.toBe(winter);
    // A slide leaves the day's shade as it is: the same object, so the strip's row stays still.
    const summer = view.result.current.sunShade;
    act(() => view.result.current.moves.slideSun(90));
    expect(view.result.current.sunShade).toBe(summer);
  });

  it('follows the roof whose sheet was opened last; that roof deleted, it is the first roof again (P1)', async () => {
    const view = await twoRoofs();
    expect(view.result.current.sunChartRoof).toBe(0);
    act(() => view.result.current.moves.pickSunDay('winter'));
    act(() => view.result.current.moves.openRoof(1));
    expect(view.result.current.sunChartRoof).toBe(1);
    act(() => void view.result.current.moves.back());
    expect(view.result.current.roofSheet).toBeNull();
    expect(view.result.current.sunChartRoof).toBe(1);
    // The line is the second roof's own shade, on the day picked.
    const { shade, middle } = shadeOf(view, 1);
    expect(within(middle, shade.part)).toBe(true);
    expect(within(shade.whole, middle)).toBe(true);
    act(() => view.result.current.moves.deleteRoofAt(1));
    await waitFor(() => expect(view.result.current.document?.roofs).toHaveLength(1));
    expect(view.result.current.sunChartRoof).toBe(0);
  });

  it('a site with no height data has no shade line', async () => {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace();
    const view = await opened(true, { ...scanned(), source: 'openstreetmap', areas: [] });
    act(() => view.result.current.moves.see('3d'));
    act(() => view.result.current.moves.openSun());
    expect(view.result.current.sunShade).toEqual({ kind: 'none' });
  });
});

/**
 * A date of the person's own (board frame 6, P3): the date chip opens the calendar; a date picked
 * closes it and is the strip's day; the way back closes the calendar first.
 */
describe('a date of the person’s own', () => {
  const FEB_14 = { year: 2027, month: 2, day: 14 };
  async function sunOpen() {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace();
    const view = await opened();
    act(() => view.result.current.moves.see('3d'));
    act(() => view.result.current.moves.openSun());
    return view;
  }

  it('the calendar opens from the date chip; a date picked is the day, and closes it', async () => {
    const view = await sunOpen();
    expect(view.result.current.sunBar.calendar).toBe(false);
    act(() => view.result.current.moves.showSunCalendar(true));
    expect(view.result.current.sunBar.calendar).toBe(true);
    act(() => view.result.current.moves.pickSunDate('2027-02-14'));
    const { sunBar, sunShade } = view.result.current;
    expect([sunBar.view?.day, sunBar.view?.date, sunBar.calendar]).toEqual(['date', FEB_14, false]);
    expect(sunBar.date).toBe('2027-02-14');
    // Text that is no day picks nothing.
    act(() => view.result.current.moves.pickSunDate('2027-02-30'));
    expect(view.result.current.sunBar.date).toBe('2027-02-14');
    // Row 3 is that date's shade, by the one model.
    expect(sunShade.kind).toBe('known');
  });

  it('a play works a date’s day once: its path is the same object from frame to frame', async () => {
    const view = await sunOpen();
    act(() => view.result.current.moves.pickSunDate('2027-02-14'));
    const path = view.result.current.sunBar.view?.path;
    act(() => view.result.current.moves.slideSun(200));
    expect(view.result.current.sunBar.view?.path).toBe(path);
  });

  it('a day chip picked while the calendar is open closes it', async () => {
    const view = await sunOpen();
    act(() => view.result.current.moves.showSunCalendar(true));
    act(() => view.result.current.moves.pickSunDay('winter'));
    expect(view.result.current.sunBar.calendar).toBe(false);
  });

  it('the way back closes the calendar, then the chart, then the strip (P14)', async () => {
    const view = await sunOpen();
    act(() => view.result.current.moves.showSunChart(true));
    act(() => view.result.current.moves.showSunCalendar(true));
    const open = () => {
      const { sunBar } = view.result.current;
      return [sunBar.calendar, sunBar.chart, sunBar.view !== null];
    };
    expect(open()).toEqual([true, true, true]);
    act(() => void view.result.current.moves.back());
    expect(open()).toEqual([false, true, true]);
    act(() => void view.result.current.moves.back());
    expect(open()).toEqual([false, false, true]);
    act(() => void view.result.current.moves.back());
    expect(open()).toEqual([false, false, false]);
  });

  it('the date and its time are kept past a close, and into LiDAR', async () => {
    const view = await sunOpen();
    act(() => view.result.current.moves.pickSunDate('2027-02-14'));
    act(() => view.result.current.moves.slideSun(240));
    act(() => view.result.current.moves.showSunCalendar(true));
    act(() => view.result.current.moves.closeSun());
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.sunBar.view).not.toBeNull());
    const bar = view.result.current.sunBar;
    expect([bar.view?.day, bar.view?.date, Math.round(bar.view?.line?.minutes ?? 0)]).toEqual([
      'date',
      FEB_14,
      240,
    ]);
    // The calendar does not come back with the strip.
    expect(bar.calendar).toBe(false);
  });
});

/**
 * The site's own clock under an open pick (R21): until the site data comes the company's clock
 * stands in; when the site's clock is another, the pick is brought onto its day's line.
 */
describe('the site’s clock becomes known while the strip is open', () => {
  it('a pick whose instant is off the day’s line by the site’s clock comes onto it', async () => {
    origin.site = { ...origin.site, pin: SANGLI.pin };
    personsPlace();
    // 17:40 in India on 26 Nov 2026: 02:10 on the 27th by a clock 14 hours east of Greenwich.
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 10, 26, 12, 10));
    try {
      // No site data answers at first: the company's clock (India's) is the site's.
      const view = await opened(true, null);
      act(() => view.result.current.moves.see('3d'));
      act(() => view.result.current.moves.openSun());
      expect(view.result.current.sunBar.view?.line?.at.hhmm).toBe('17:40');
      stored.siteData = { ...scanned(), timeZone: 'Pacific/Kiritimati' };
      act(() => view.result.current.site.retry());
      await waitFor(() => expect(view.result.current.site.read.kind).toBe('ready'));
      const line = view.result.current.sunBar.view?.line;
      expect(line?.minutes).toBeGreaterThanOrEqual(0);
      expect(line?.minutes).toBeLessThanOrEqual(line?.spanMinutes ?? 0);
      expect(view.result.current.sunBar.view?.sun).not.toBeNull();
    } finally {
      clock.mockRestore();
    }
  });
});
