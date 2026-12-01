import type { HeightGrid, RoofScene } from '@heliogrid/domain';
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
const grid: HeightGrid = {
  west: -60,
  south: -60,
  stepM: 0.5,
  cols: 240,
  rows: 240,
  heights: new Float32Array(0),
};

describe('the shadows’ box of the scene', () => {
  it('a scan: its square, moved with the line-up', () => {
    expect(sceneShadowBoxOf(scene, 1, [grid], { east: 2, north: -1, lift: 0 })).toEqual({
      east: 2,
      north: -1,
      halfM: 60,
    });
  });

  it('no scan: the roofs as scaled, with their tallest', () => {
    const box = sceneShadowBoxOf(scene, 2, [], null);
    expect(box.east).toBeCloseTo(4, 5);
    expect(box.halfM).toBeCloseTo(Math.hypot(24, 8) / 2 + 9 + 4, 5);
  });
});
