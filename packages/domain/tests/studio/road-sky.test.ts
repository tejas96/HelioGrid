import { describe, expect, it } from 'vitest';
import {
  type RoadCamera,
  roadCameraOf,
  roadSkyOf,
  roadSkyRuns,
} from '../../src/studio/road-camera';
import { sunAt, towardSunOf } from '../../src/studio/sun';

/**
 * Sita Niwas, Sangli, from its north street: where the map provider's viewer said the photo stands
 * and looks at a desktop, and the roof's highest corner on that photo (`road-camera.test.ts`).
 */
const SITA = roadCameraOf({
  photo: { east: 9.303797796510827, north: 27.483975091512463 },
  streetM: 0.8,
  headingDeg: 201,
  pitchDeg: 12,
  zoom: 1,
  width: 1280,
  height: 800,
  lineUp: { east: 0, north: 1, lift: 0 },
});
const SITA_ROOF_TOP_Y = 94.8;

describe('the sky on the photo (board frame 11)', () => {
  // A photo that looks due south and level, 90° across a 1000 × 500 box.
  const south: RoadCamera = {
    ...roadCameraOf({
      photo: { east: 0, north: 0 },
      streetM: 0,
      headingDeg: 180,
      pitchDeg: 0,
      zoom: 1,
      width: 1000,
      height: 500,
      lineUp: { east: 0, north: 0, lift: 0 },
    }),
  };
  const sky = (azimuthDegrees: number, elevationDegrees: number) =>
    towardSunOf({ azimuthDegrees, elevationDegrees });

  it.each([
    // azimuth, elevation → the spot on the photo
    ['the sun due south on the horizon: the middle', 180, 0, 500, 250],
    ['the sun in the south-west: the right side (the lens looks south)', 225, 0, 1000, 250],
    ['the sun in the south-east: the left side', 135, 0, 0, 250],
    ['20° up: tan 20° of the half height 0.5 over the middle', 180, 20, 500, 68.0],
  ])('%s', (_, azimuth, elevation, x, y) => {
    const at = roadSkyOf(south, sky(azimuth, elevation));
    expect(at?.x).toBeCloseTo(x, 0);
    expect(at?.y).toBeCloseTo(y, 0);
  });

  it('stands where the lens is, not where the street is: far out, a line-up never moves it', () => {
    const moved = { ...south, east: 30, north: -12, heightM: 9 };
    expect(roadSkyOf(moved, sky(200, 30))).toEqual(roadSkyOf(south, sky(200, 30)));
  });

  it('has no place behind the lens, nor off its side', () => {
    expect(roadSkyOf(south, sky(0, 30))).toBeNull();
    expect(roadSkyOf(south, sky(270, 0))).toBeNull();
  });

  it('puts Sita Niwas’s winter sun at 15:00 over its roof, right of the photo’s middle', () => {
    // 21 December 2026, 15:00 in India (09:30 UTC), at Sangli; the north street's photo looks 201°.
    const at = sunAt({ latitude: 16.8524, longitude: 74.5815 }, Date.UTC(2026, 11, 21, 9, 30));
    const spot = roadSkyOf(SITA, towardSunOf(at));
    expect(spot).not.toBeNull();
    expect(spot?.x).toBeGreaterThan(SITA.width / 2);
    expect(spot?.x).toBeLessThan(SITA.width);
    expect(spot?.y).toBeLessThan(SITA_ROOF_TOP_Y);
  });

  it('breaks a path where it leaves the lens, so no line crosses the photo between its ends', () => {
    // A day from the east, over the south, to the west: the two ends are off the lens's sides.
    const day = [60, 90, 120, 150, 180, 210, 240, 270, 300].map((azimuth) => sky(azimuth, 10));
    const runs = roadSkyRuns(south, day);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toHaveLength(5);
    // A path that leaves and comes back is two runs.
    const twice = [sky(150, 5), sky(180, 5), sky(0, 5), sky(180, 8), sky(210, 8)];
    expect(roadSkyRuns(south, twice)).toHaveLength(2);
    // A lone point is no line.
    expect(roadSkyRuns(south, [sky(180, 5), sky(0, 5)])).toHaveLength(0);
  });
});
