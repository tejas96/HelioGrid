import { describe, expect, it } from 'vitest';
import { shadeFieldOf, siteShadeFieldOf } from '../../src/studio/site-shade-field';
import { pictureLightAt, sunWayOf } from '../../src/studio/site-shade-light';
import { boxOf, gridOf, inBox } from './site-support';

/**
 * The shade field (`T-M05-002`, I4): the height map itself as what casts the 3D view's shadows —
 * every cell at its own height, a tree as the scan reads it, never a block that stands for it.
 * The sun's light on it is `site-shade-light.test.ts`.
 */

const NO_SHIFT = { east: 0, north: 0, lift: 0 };
const fieldOver = (heightOf: Parameters<typeof gridOf>[2], size = 60, stepM = 0.25) => {
  const field = shadeFieldOf([gridOf(size, stepM, heightOf)]);
  if (field === null) throw new Error('no field');
  return field;
};

describe('the field made of the map’s grids', () => {
  it('no grid, or none with a height: no field', () => {
    expect(shadeFieldOf([])).toBeNull();
    expect(shadeFieldOf([gridOf(4, 1, () => Number.NaN)])).toBeNull();
  });

  it('a sharper grid is read where it lies, the metre grid round it; the highest cell is its top', () => {
    const sharp = gridOf(8, 0.25, () => 5);
    const metre = gridOf(40, 1, () => 1);
    const field = shadeFieldOf([sharp, metre]);
    expect(field).toMatchObject({ west: -20, south: -20, stepM: 0.25, cols: 160, rows: 160 });
    expect(field?.topM).toBe(5);
    expect(field?.lowM).toBe(1);
    const at = (east: number, north: number) =>
      field?.casts[Math.floor((north + 20) / 0.25) * 160 + Math.floor((east + 20) / 0.25)];
    expect(at(0.1, 0.1)).toBe(5);
    expect(at(3.9, -3.9)).toBe(5);
    expect(at(4.1, 0.1)).toBe(1);
    expect(at(-19.9, 19.9)).toBe(1);
  });

  it('a metre grid round a sharp one is one smooth surface on the field’s cells: a slope has no steps to shade itself', () => {
    // A slope that rises 0.5 m each metre to the north, read on a metre grid.
    const metre = gridOf(40, 1, (p) => 10 + p.north * 0.5);
    const field = shadeFieldOf([gridOf(4, 0.25, () => 10), metre]);
    if (field === null) throw new Error('no field');
    // Up the slope at east 10.1, cell by cell: each a quarter metre on stands an eighth higher.
    const col = Math.floor((10.1 + 20) / 0.25);
    const up = Array.from({ length: 8 }, (_, k) => field.casts[(100 + k) * field.cols + col] ?? 0);
    up.slice(1).forEach((h, k) => {
      expect(h - (up[k] as number)).toBeCloseTo(0.125, 5);
    });
    // The sun over the slope's own steepness lights every spot of it; a metre's steps would not.
    const lit = Array.from({ length: 40 }, (_, k) =>
      pictureLightAt(field, { east: 10.1, north: 5 + k * 0.1 }, sunWayOf(0, 35)),
    );
    expect(lit.every((light) => light === 1)).toBe(true);
  });

  it('a cell with no height casts nothing, and the shade on it is caught at the ground beside it', () => {
    // A hole 4 m a side in a deck 8 m up, with the ground 0 m beside the deck.
    const field = fieldOver((p) => {
      if (inBox(-2, -2, 2, 2)(p)) return Number.NaN;
      return inBox(-6, -6, 6, 6)(p) ? 8 : 0;
    });
    const i = Math.floor(30 / 0.25) * field.cols + Math.floor(30 / 0.25);
    expect(field.casts[i]).toBe(field.lowM);
    // The hole's middle is 2 m from the deck on every side: the lowest ground within reach of it.
    expect(field.stands[i]).toBe(8);
    const edge = Math.floor(30 / 0.25) * field.cols + Math.floor(24.5 / 0.25);
    expect(field.stands[edge]).toBe(8);
    expect(field.casts[edge]).toBe(8);
  });

  it('a site too wide for the field is read on wider cells, and a thin wall stays', () => {
    // 600 m at a quarter metre is 2,400 cells: over the most a field holds, so each is half a metre.
    const field = shadeFieldOf([
      gridOf(600, 0.25, (p) => (p.east > 10 && p.east < 10.25 && p.north < 0 ? 9 : 0)),
    ]);
    expect(field).toMatchObject({ stepM: 0.5, cols: 1200, rows: 1200 });
    const i = Math.floor(100 / 0.5) * 1200 + Math.floor(310.1 / 0.5);
    expect(field?.casts[i]).toBe(9);
  });
});

describe('the map under the drawn roofs', () => {
  it('a drawn roof takes its own cells out of the field, and is not laid in: the model casts its own', () => {
    // The scan's building, 6 m, where the person drew a roof 6 m up; a neighbour 9 m high east of it.
    const grid = gridOf(60, 0.25, (p) => {
      if (inBox(-4, -4, 4, 4)(p)) return 6;
      return inBox(10, -4, 14, 4)(p) ? 9 : 0;
    });
    const field = siteShadeFieldOf({
      areas: [{ grid, surround: grid }],
      lineUp: NO_SHIFT,
      cuts: [{ outline: boxOf(-4, -4, 4, 4), topM: 6 }],
    });
    if (field === null) throw new Error('no field');
    const at = (east: number, north: number) =>
      field.casts[Math.floor((north + 30) / 0.25) * field.cols + Math.floor((east + 30) / 0.25)];
    expect(at(0.1, 0.1)).toBe(field.lowM);
    expect(at(12.1, 0.1)).toBe(9);
    expect(at(-10.1, 0.1)).toBe(0);
  });

  it('the drawn roofs’ own shade is caught on the ground their building stands on — the map’s shade still where the map stands', () => {
    // A building 20 m by 8 m and 6 m high; the person drew a roof on its west end only. A
    // neighbour 9 m high stands east of it.
    const grid = gridOf(60, 0.25, (p) => {
      if (inBox(-10, -4, 10, 4)(p)) return 6;
      return inBox(14, -4, 18, 4)(p) ? 9 : 0.5;
    });
    const field = siteShadeFieldOf({
      areas: [{ grid, surround: grid }],
      lineUp: NO_SHIFT,
      cuts: [{ outline: boxOf(-10, -4, -2, 4), topM: 6 }],
      own: [{ outline: boxOf(-10, -4, 10, 4), footM: 0.5 }],
    });
    if (field === null) throw new Error('no field');
    const cell = (east: number, north: number) =>
      Math.floor((north + 30) / 0.25) * field.cols + Math.floor((east + 30) / 0.25);
    // The rest of the building, east of the drawn roof: the map stands 6 m, the model's shade lands at 0.5 m.
    expect([field.stands[cell(5, 0)], field.feet[cell(5, 0)]]).toEqual([6, 0.5]);
    // The neighbour is no drawn roof's building: both are caught on its top.
    expect([field.stands[cell(16, 0)], field.feet[cell(16, 0)]]).toEqual([9, 9]);
    // Open ground: both on the ground.
    expect([field.stands[cell(-20, 0)], field.feet[cell(-20, 0)]]).toEqual([0.5, 0.5]);
    // The rest of the building still casts: the map's shade and the numbers lose nothing.
    expect(field.casts[cell(5, 0)]).toBe(6);
  });

  it('with no building of a drawn roof’s own, the model’s shade is caught where the map’s is', () => {
    const grid = gridOf(20, 0.5, (p) => (inBox(-2, -2, 2, 2)(p) ? 4 : 0));
    const field = siteShadeFieldOf({
      areas: [{ grid, surround: grid }],
      lineUp: NO_SHIFT,
      cuts: [],
    });
    expect(field?.feet).toEqual(field?.stands);
  });

  it('the line-up moves and lifts the field with the map', () => {
    const grid = gridOf(20, 0.5, () => 2);
    const field = siteShadeFieldOf({
      areas: [{ grid, surround: grid }],
      lineUp: { east: 1.5, north: -2, lift: 0.75 },
      cuts: [],
    });
    expect(field).toMatchObject({ west: -8.5, south: -12, topM: 2.75, lowM: 2.75 });
  });
});
