import { sceneLightOf, sunBarViewOf, towardSunOf } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { sceneLightViewOf, sunSkyOf } from '../../src/react/sun-sky-view';

/**
 * The sun's scene as the 3D draws it (`T-M05-002`, S2.2): every point a step toward the sun; the
 * day picked solid with its hours, the other days as ghosts; LiDAR stays dark (R11).
 */
const SANGLI = { latitude: 16.85, longitude: 74.58 };
const NOON_IN_INDIA = Date.UTC(2026, 10, 26, 6, 30);
const view = sunBarViewOf(
  { day: 'today', atMs: NOON_IN_INDIA },
  SANGLI,
  'Asia/Kolkata',
  NOON_IN_INDIA,
);

describe('the sun’s scene', () => {
  it('the day picked: its path, its sun and its hours each a step toward the sun; three ghosts', () => {
    const sky = sunSkyOf(view, false, 2);
    expect(sky.path).toHaveLength(view.path.length);
    expect(sky.path[6]).toEqual(
      towardSunOf(view.path[6] ?? { azimuthDegrees: 0, elevationDegrees: 0 }),
    );
    expect(sky.sun?.toward).toEqual(
      towardSunOf(view.sun ?? { azimuthDegrees: 0, elevationDegrees: 0 }),
    );
    expect(sky.ghosts.map((ghost) => ghost.day)).toEqual(['winter', 'summer', 'equinox']);
    // The sun's view frames the path from its highest sun: due south at Sangli in November.
    expect(sky.noon?.azimuthDegrees).toBeCloseTo(180, -1);
    expect(sky.noon?.elevationDegrees).toBe(
      Math.max(...view.path.map((at) => at.elevationDegrees)),
    );
    expect(sky.ghosts.every((ghost) => ghost.path.every(([, up]) => up >= 0))).toBe(true);
  });

  it('at sunset the disc and the path’s end stand on the ground’s line, never under it (B4)', () => {
    const set = sunBarViewOf(
      { day: 'today', atMs: view.line?.toMs ?? 0 },
      SANGLI,
      'Asia/Kolkata',
      NOON_IN_INDIA,
    );
    expect(set.sun?.elevationDegrees).toBeLessThan(0);
    const sky = sunSkyOf(set, false, 2);
    expect(sky.sun?.toward[1]).toBe(0);
    expect(sky.path[sky.path.length - 1]?.[1]).toBe(0);
    expect(sky.path.every(([, up]) => up >= 0)).toBe(true);
  });

  it.each([
    ['every second hour on a wide screen', 2],
    ['every third on a phone', 3],
  ])('the hours: %s', (_, every) => {
    const hours = sunSkyOf(view, false, every).hours;
    expect(hours.length).toBeGreaterThan(1);
    expect(hours.every((hour) => hour.at.hour % every === 0)).toBe(true);
  });

  it('LiDAR stays dark: no disc, no path, no ghost, no hour, no sky of its own', () => {
    const sky = sunSkyOf(view, true, 2);
    expect(sky.sky).toBeNull();
    expect([sky.sun, sky.noon, sky.path.length, sky.ghosts.length, sky.hours.length]).toEqual([
      null,
      null,
      0,
      0,
      0,
    ]);
  });
});

describe('the sky and the light (S2.3)', () => {
  it('noon in late November: the day’s sky, and a disc as warm as its light', () => {
    const sky = sunSkyOf(view, false, 2);
    expect(sky.sky).toEqual({ from: 'dawn', to: 'day', share: 1 });
    expect(sky.sun?.warmth).toBe(sceneLightOf(view.sun?.elevationDegrees ?? 0).warmth);
  });

  it('a sun set 1° under the west: lit from the west just over the horizon, warm, no shadows', () => {
    const light = sceneLightViewOf({ azimuthDegrees: 250, elevationDegrees: -1 });
    expect(light.toward).toEqual(towardSunOf({ azimuthDegrees: 250, elevationDegrees: 2 }));
    expect([light.warmth, light.shadows]).toEqual([1, false]);
  });

  it('a high sun lights from where it stands', () => {
    const sun = { azimuthDegrees: 180, elevationDegrees: 50 };
    expect(sceneLightViewOf(sun).toward).toEqual(towardSunOf(sun));
  });
});
