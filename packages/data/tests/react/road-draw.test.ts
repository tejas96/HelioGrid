import { describe, expect, it } from 'vitest';
import { roadDrawOf } from '../../src/react/road-draw';
import type { SunSkyDay, SunSkyNow } from '../../src/react/sun-sky-view';

/** A photo due north of the house, looking south, level, 90° across a 1000 × 500 box. */
const PHOTO = { id: 'pano', east: 0, north: 20 };
const LOOK = { headingDeg: 180, pitchDeg: 0, zoom: 1, width: 1000, height: 500 };
const NO_LINE_UP = { east: 0, north: 0, lift: 0 };
/** Steps toward the sun, as the scene names them: east, up, south. */
const SOUTH_LOW: [number, number, number] = [0, 0, 1];
const SOUTH_WEST: [number, number, number] = [-Math.SQRT1_2 * 0.9, 0.2, Math.SQRT1_2 * 0.9];
const NORTH: [number, number, number] = [0, 0.3, -1];
const DAY: SunSkyDay = {
  path: [SOUTH_LOW, SOUTH_WEST, NORTH],
  noon: { azimuthDegrees: 180, elevationDegrees: 60 },
  ghosts: [{ day: 'summer', path: [SOUTH_LOW, SOUTH_WEST] }],
  dots: [SOUTH_LOW, NORTH],
};
const sunAt = (toward: [number, number, number] | null): SunSkyNow => ({
  sun:
    toward === null
      ? null
      : { toward, elevationDegrees: 10, warmth: 0.5, at: { hour: 15, minute: 0, hhmm: '15:00' } },
  sky: null,
});
const drawOf = (photo: typeof PHOTO | null, lineUp = NO_LINE_UP) =>
  roadDrawOf({ photo, streetM: 0, lineUp, edges: [] });

describe('the time strip’s sun on a street photo (board frame 11)', () => {
  it('draws the day, its ghosts, the hours the lens sees and the sun', () => {
    const sky = drawOf(PHOTO).sky(LOOK, DAY, sunAt(SOUTH_LOW));
    expect(sky.path).toHaveLength(1);
    expect(sky.path[0]).toHaveLength(2);
    expect(sky.ghosts).toHaveLength(1);
    // The north hour is behind the lens: no dot.
    expect(sky.dots).toHaveLength(1);
    expect(sky.dots[0]?.x).toBeCloseTo(500, 6);
    expect(sky.sun?.x).toBeCloseTo(500, 6);
    expect(sky.sun?.y).toBeCloseTo(250, 6);
  });

  it('has no sun while it is down, or behind the lens', () => {
    expect(drawOf(PHOTO).sky(LOOK, DAY, sunAt(null)).sun).toBeNull();
    expect(drawOf(PHOTO).sky(LOOK, DAY, sunAt(NORTH)).sun).toBeNull();
  });

  it('is the same sky whatever the line-up: it stands far out', () => {
    const moved = drawOf(PHOTO, { east: 3, north: -2, lift: 1 }).sky(LOOK, DAY, sunAt(SOUTH_WEST));
    expect(moved).toEqual(drawOf(PHOTO).sky(LOOK, DAY, sunAt(SOUTH_WEST)));
  });

  it('draws nothing with no photo', () => {
    expect(drawOf(null).sky(LOOK, DAY, sunAt(SOUTH_LOW))).toEqual({
      path: [],
      ghosts: [],
      dots: [],
      sun: null,
    });
  });
});
