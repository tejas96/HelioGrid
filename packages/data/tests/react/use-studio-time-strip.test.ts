// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { readSiteInPlace } from '../../src/react/site-readers';
import { box, opened, personsPlace, scanned, TRACED } from './lidar-origin';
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
  const times = (view: Awaited<ReturnType<typeof twoRoofs>>) => {
    const shade = view.result.current.sunShade;
    return shade.kind === 'known'
      ? shade.stretches.map((s) => `${s.from.hhmm}–${s.to.hhmm}`)
      : shade.kind;
  };

  it('is the chart’s own shade on a day the chart draws, and follows the day picked', async () => {
    const view = await twoRoofs();
    act(() => view.result.current.moves.pickSunDay('winter'));
    await waitFor(() => expect(view.result.current.sunShade.kind).toBe('known'));
    const december = view.result.current.site
      .sunChartOf(0)
      ?.days.find((day) => day.key === 'december');
    expect(times(view)).toEqual(december?.shade.map((s) => `${s.from.hhmm}–${s.to.hhmm}`));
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
    // The line is the second roof's own shade: its chart's, on the day picked.
    const december = view.result.current.site
      .sunChartOf(1)
      ?.days.find((day) => day.key === 'december');
    expect(times(view)).toEqual(december?.shade.map((s) => `${s.from.hhmm}–${s.to.hhmm}`));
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
