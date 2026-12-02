import type { RoofScene } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { sceneShadowBoxOf } from '../../src/react/scene-shadow-box';

/**
 * The shadows' box from what the 3D draws (`T-M05-002`, S2.5): the roofs as scaled on the picture,
 * and the sharp scan where the map is lined up.
 */
const prism = (west: number, east: number, topM: number) =>
  ({
    outer: [
      { east: west, north: -2 },
      { east, north: -2 },
      { east, north: 2 },
      { east: west, north: 2 },
    ],
    topM,
  }) as unknown as RoofScene['prisms'][number];
const scene = { prisms: [prism(-4, 4, 6), prism(4, 8, 9)] } as unknown as RoofScene;
/** The scan's ground where it shows: LiDAR's, or the 3D view's in the real street, lined up. */
const SCAN = { west: -58, east: 62, south: -61, north: 59 };

describe('the shadows’ box of the scene', () => {
  it('a scan shown, with or without the sun’s bar: its square', () => {
    expect(sceneShadowBoxOf(scene, 1, SCAN)).toEqual({
      east: 2,
      north: -1,
      halfM: 60,
    });
  });

  it('no scan: the roofs as scaled, with their tallest', () => {
    const box = sceneShadowBoxOf(scene, 2, null);
    expect(box.east).toBeCloseTo(4, 5);
    expect(box.halfM).toBeCloseTo(Math.hypot(24, 8) / 2 + 9 + 4, 5);
  });
});
