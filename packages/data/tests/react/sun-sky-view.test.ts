import { sunBarViewOf, towardSunOf } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { sunSkyOf } from '../../src/react/sun-sky-view';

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
    expect(sky.path[0]).toEqual(
      towardSunOf(view.path[0] ?? { azimuthDegrees: 0, elevationDegrees: 0 }),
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
    expect(sky.ghosts.every((ghost) => ghost.path.every(([, up]) => up > 0))).toBe(true);
  });

  it.each([
    ['every second hour on a wide screen', 2],
    ['every third on a phone', 3],
  ])('the hours: %s', (_, every) => {
    const hours = sunSkyOf(view, false, every).hours;
    expect(hours.length).toBeGreaterThan(1);
    expect(hours.every((hour) => hour.at.hour % every === 0)).toBe(true);
  });

  it('LiDAR stays dark: no disc, no path, no ghost, no hour', () => {
    const sky = sunSkyOf(view, true, 2);
    expect([sky.sun, sky.noon, sky.path.length, sky.ghosts.length, sky.hours.length]).toEqual([
      null,
      null,
      0,
      0,
      0,
    ]);
  });
});
