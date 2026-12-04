import type { HeightGrid, RoofScene } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { sceneShadeFieldOf } from '../../src/react/scene-shade-field';

/**
 * The site's shade field for the 3D scene (`T-M05-002`, part g, I4): the height map itself casts,
 * cut under the roofs the person drew — in the design's order, each at the model's own level —
 * wherever they lined the map up.
 */

const STEP_M = 0.5;
const SIDE = 80;
/** A grid 40 m a side round the pin, each cell's height from its middle. */
function gridOf(at: (east: number, north: number) => number): HeightGrid {
  const heights = new Float32Array(SIDE * SIDE);
  for (let r = 0; r < SIDE; r += 1) {
    for (let c = 0; c < SIDE; c += 1) {
      heights[r * SIDE + c] = at(-20 + (c + 0.5) * STEP_M, -20 + (r + 0.5) * STEP_M);
    }
  }
  return { west: -20, south: -20, stepM: STEP_M, cols: SIDE, rows: SIDE, heights };
}
const box = (west: number, south: number, east: number, north: number) => [
  { east: west, north: south },
  { east, north: south },
  { east, north },
  { east: west, north },
];
const inside = (e: number, n: number, w: number, s: number, ea: number, no: number) =>
  e >= w && e < ea && n >= s && n < no;
/** The scan's own building 6 m high where the first roof is drawn, a neighbour 9 m high east of it. */
const grid = gridOf((e, n) => {
  if (inside(e, n, -4, -4, 4, 4)) return 6;
  return inside(e, n, 10, -4, 14, 4) ? 9 : 0;
});
const grids = { areas: [{ grid, surround: grid }], buildings: [] };
const levelsOf = (...tops: number[]): RoofScene['levels'] =>
  tops.map((topM) => ({ footM: 0, topM }));
const NONE = { east: 0, north: 0, lift: 0 };

describe('the shade field the 3D scene casts from', () => {
  it('no grids yet: no field', () => {
    expect(sceneShadeFieldOf(null, { roofs: [], levels: [] }, NONE)).toBeNull();
  });

  it('no roof drawn: every building of the map casts at its own height, marched half a cell on', () => {
    const shade = sceneShadeFieldOf(grids, { roofs: [], levels: [] }, NONE);
    expect(shade).toMatchObject({ strideM: 0.25, highest: { cols: 10, rows: 10, blockCells: 8 } });
    expect(shade?.field).toMatchObject({ stepM: 0.5, cols: 80, rows: 80, lowM: 0, topM: 9 });
    const at = (east: number, north: number) =>
      shade?.field.casts[Math.floor((north + 20) / STEP_M) * 80 + Math.floor((east + 20) / STEP_M)];
    expect([at(0, 0), at(12, 0), at(-10, 0)]).toEqual([6, 9, 0]);
  });

  it('a drawn roof takes the map under it — the model casts its own shade — and the neighbour stays', () => {
    const drawn = { roofs: [{ corners: box(-4, -4, 4, 4) }], levels: levelsOf(6) };
    const shade = sceneShadeFieldOf(grids, drawn, NONE);
    const at = (east: number, north: number) =>
      shade?.field.casts[Math.floor((north + 20) / STEP_M) * 80 + Math.floor((east + 20) / STEP_M)];
    expect([at(0, 0), at(3.6, -3.6), at(12, 0)]).toEqual([0, 0, 9]);
  });

  it('a roof drawn on part of the scan’s building: the model’s own shade lands on that building’s ground, the map’s on its top', () => {
    // The scan's building is 8 m a side; the person drew its west half. Its ground is the datum.
    const withBuilding = {
      ...grids,
      buildings: [{ outline: box(-4, -4, 4, 4), groundM: 0, heightM: null, floorsAbove: null }],
    };
    const drawn = { roofs: [{ corners: box(-4, -4, 0, 4) }], levels: levelsOf(6) };
    const shade = sceneShadeFieldOf(withBuilding, drawn, NONE);
    const cell = Math.floor((0 + 20) / STEP_M) * 80 + Math.floor((2.6 + 20) / STEP_M);
    expect([shade?.field.stands[cell], shade?.field.feet[cell]]).toEqual([6, 0]);
    // The neighbour is no drawn roof's building: both on its top.
    const beside = Math.floor((0 + 20) / STEP_M) * 80 + Math.floor((12 + 20) / STEP_M);
    expect([shade?.field.stands[beside], shade?.field.feet[beside]]).toEqual([9, 9]);
  });

  it('the map moved by the line-up is cut where it then lies', () => {
    // The map 3 m east and lifted 1 m: its building lies from −1 to 7, where the roof is drawn.
    const drawn = { roofs: [{ corners: box(-1, -4, 7, 4) }], levels: levelsOf(7) };
    const shade = sceneShadeFieldOf(grids, drawn, { east: 3, north: 0, lift: 1 });
    expect(shade?.field).toMatchObject({ west: -17, lowM: 1, topM: 10 });
    const at = (east: number, north: number) =>
      shade?.field.casts[Math.floor((north + 20) / STEP_M) * 80 + Math.floor((east + 17) / STEP_M)];
    expect([at(3, 0), at(15, 0)]).toEqual([1, 10]);
  });

  it('a found thing turned to cast none cuts the scan under it, and only there (T-M05-003)', () => {
    // The 9 m neighbour stands in for a found tree a person turned off.
    const extra = [{ outline: box(10, -4, 14, 4), topM: 9 }];
    const shade = sceneShadeFieldOf(grids, { roofs: [], levels: [], extra }, NONE);
    const at = (east: number, north: number) =>
      shade?.field.casts[Math.floor((north + 20) / STEP_M) * 80 + Math.floor((east + 20) / STEP_M)];
    expect(at(12, 0)).toBe(shade?.field.lowM);
    expect(at(0, 0)).toBe(6);
  });
});
