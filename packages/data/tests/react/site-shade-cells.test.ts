import type { HeightGrid, SiteBuilding } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import {
  shadeCasterOf as casterOf,
  shadeCatcherOf as catcherOf,
  shadeCutsFor,
  shadeLayersOf,
} from '../../src/react/site-shade-cells';

/**
 * The site's shade and sunlight as the scene draws them (`T-M05-002`, part g): the drawn roofs
 * cast their own shade, so the height map's cells under them and against their walls cast none —
 * unless a neighbour stands taller there — wherever the person lined the map up; and a roof's
 * sunlight never hangs past its walls.
 */

const STEP_M = 0.5;
const SIDE = 60;
const NONE = { east: 0, north: 0, lift: 0 };
/** Six corners a cell, three numbers each. */
const PER_CELL = 18;

/** A grid 30 m a side from (-10, -10), each point's height from `at`. */
function gridOf(at: (east: number, north: number) => number): HeightGrid {
  const heights = new Float32Array(SIDE * SIDE);
  for (let r = 0; r < SIDE; r += 1) {
    for (let c = 0; c < SIDE; c += 1)
      heights[r * SIDE + c] = at(-10 + c * STEP_M, -10 + r * STEP_M);
  }
  return { west: -10, south: -10, stepM: STEP_M, cols: SIDE, rows: SIDE, heights };
}

const box = (west: number, south: number, east: number, north: number) => [
  { east: west, north: south },
  { east, north: south },
  { east, north },
  { east: west, north },
];
const within = (e: number, n: number, w: number, s: number, ea: number, no: number) =>
  e >= w && e < ea && n >= s && n < no;
const cellsCast = (positions: Float32Array) => positions.length / PER_CELL;

/** A grid as the scene's one shade layer: the whole of it, with the site's buildings made clean. */
const layerOf = (grid: HeightGrid, buildings: readonly SiteBuilding[] = []) => {
  const [layer] = shadeLayersOf([{ grid, skip: null }], buildings);
  if (layer === undefined) throw new Error('no layer');
  return layer;
};
type Drawn = Parameters<typeof casterOf>[1];
type LineUp = Parameters<typeof casterOf>[2];
const shadeCasterOf = (grid: HeightGrid, drawn: Drawn, lineUp: LineUp) =>
  casterOf(layerOf(grid), drawn, lineUp);
const shadeCatcherOf = (grid: HeightGrid, lineUp: LineUp) => catcherOf(layerOf(grid), lineUp);

/** Drawn roofs as the caster takes them: each outline with its top, in the design's order. */
const drawnOf = (...roofs: { outline: ReturnType<typeof box>; topM: number }[]) => ({
  roofs: roofs.map((roof) => ({ corners: roof.outline })),
  levels: roofs.map((roof) => ({ footM: 0, topM: roof.topM })),
});
const NO_ROOFS = drawnOf();

describe('the height map’s shadow caster', () => {
  const house = gridOf((e, n) => (within(e, n, 0, 0, 4, 4) ? 6 : 0));
  const roof = { outline: box(0, 0, 4, 4), topM: 6 };

  it('the map under a drawn roof and against its walls casts nothing: the model casts it', () => {
    expect(cellsCast(shadeCasterOf(house, NO_ROOFS, NONE))).toBeGreaterThan(0);
    expect(cellsCast(shadeCasterOf(house, drawnOf(roof), NONE))).toBe(0);
  });

  it.each([
    ['as high as the roof: its wall, left out', 6, false],
    ['taller by more than half a metre: a neighbour’s wall, kept', 12, true],
  ])('a wall half a metre past the roof’s %s', (_, heightM, casts) => {
    const grid = gridOf((e, n) => {
      if (within(e, n, 0, 0, 4, 4)) return 6;
      return within(e, n, 4.5, 0, 5, 4) ? heightM : 0;
    });
    expect(cellsCast(shadeCasterOf(grid, drawnOf(roof), NONE)) > 0).toBe(casts);
  });

  it.each([
    ['a sloped roof, its ridge 1.75 m over its low edge', (e: number) => 6 + 0.5 * e],
    ['a terrace whose 1 m parapet the map reads', (e: number) => (e < 0.5 || e >= 3.5 ? 7 : 6)],
  ])('%s: its own edge is still its own, though higher than its deck', (_, top) => {
    const grid = gridOf((e, n) => (within(e, n, 0, 0, 4, 4) ? top(e) : 0));
    expect(cellsCast(shadeCasterOf(grid, drawnOf(roof), NONE))).toBe(0);
  });

  it('lined up, the cut follows the map: the house drawn 2 m east of the map stays cut', () => {
    const drawn = { outline: box(2, 0, 6, 4), topM: 6 };
    expect(cellsCast(shadeCasterOf(house, drawnOf(drawn), NONE))).toBeGreaterThan(0);
    expect(cellsCast(shadeCasterOf(house, drawnOf(drawn), { east: 2, north: 0, lift: 0 }))).toBe(0);
  });

  it('lined up, the caster stands where the map was moved and lifted', () => {
    const cast = shadeCasterOf(house, NO_ROOFS, { east: 2, north: 0, lift: 1 });
    const xs = Array.from({ length: cast.length / 3 }, (_, i) => cast[i * 3] as number);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(1.5);
    expect(Math.max(...Array.from(cast).filter((_, i) => i % 3 === 1))).toBe(7);
  });
});

/** The heights a catcher's corners stand at, inside a box on the ground. */
function heightsWithin(
  positions: Float32Array,
  west: number,
  south: number,
  east: number,
  north: number,
) {
  const ys: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] as number;
    const n = -(positions[i + 2] as number);
    if (x > west && x < east && n > south && n < north) ys.push(positions[i + 1] as number);
  }
  return ys;
}
const cornersOf = (positions: Float32Array) =>
  Array.from({ length: positions.length / 3 }, (_, i) =>
    Array.from(positions.subarray(i * 3, i * 3 + 3)).join(','),
  );

describe('the height map’s shadow catcher', () => {
  const house = gridOf((e, n) => (within(e, n, 0, 0, 4, 4) ? 6 : 0));

  it('catches shade at the height the map reads: a neighbour’s top catches it up there, not under itself', () => {
    const catcher = shadeCatcherOf(house, NONE);
    expect(heightsWithin(catcher, 0.5, 0.5, 3.5, 3.5).every((y) => y === 6)).toBe(true);
    expect(heightsWithin(catcher, 8, 8, 12, 12).every((y) => y === 0)).toBe(true);
  });

  it('covers the whole map, the bare ground and the drawn roofs’ ground alike', () => {
    expect(cellsCast(shadeCatcherOf(house, NONE))).toBe(SIDE * SIDE);
  });

  it('stands on the caster’s own corners, so a top shades nothing of itself', () => {
    const catcher = new Set(cornersOf(shadeCatcherOf(house, NONE)));
    expect(
      cornersOf(shadeCasterOf(house, NO_ROOFS, NONE)).every((corner) => catcher.has(corner)),
    ).toBe(true);
  });

  it('lined up, the catcher stands where the map was moved and lifted', () => {
    const catcher = shadeCatcherOf(house, { east: 2, north: 0, lift: 1 });
    expect(heightsWithin(catcher, 2.5, 0.5, 5.5, 3.5).every((y) => y === 7)).toBe(true);
  });
});

/**
 * Clean blocks cast the 3D view's shadows (I4): a building's cells stand as blocks — a flat top at
 * their level, upright walls down to the ground — and what is no building stays one smooth surface.
 */
describe('a building casts and catches as clean blocks (I4)', () => {
  const rough = (e: number, n: number) =>
    ((Math.round(e * 2) * 7 + Math.round(n * 2) * 13) % 9) / 20;
  // A rough 6 m house the site data outlines, and a rough 5 m tree it does not.
  const grid = gridOf((e, n) => {
    if (within(e, n, 0, 0, 4, 4)) return 6 + rough(e, n);
    return within(e, n, 10, 10, 12, 12) ? 5 + rough(e, n) : 0;
  });
  const building: SiteBuilding = {
    outline: box(0, 0, 4, 4),
    groundM: 0,
    heightM: null,
    floorsAbove: null,
  };
  const layer = layerOf(grid, [building]);
  type Corner = [number, number, number];
  /** The triangles of a mesh, each as its three corners: x east, y up, z south. */
  const trianglesOf = (positions: Float32Array): Corner[][] =>
    Array.from({ length: positions.length / 9 }, (_, t) =>
      [0, 1, 2].map(
        (k) => Array.from(positions.subarray(t * 9 + k * 3, t * 9 + k * 3 + 3)) as Corner,
      ),
    );
  const flat = (triangle: Corner[]) => new Set(triangle.map((corner) => corner[1])).size === 1;
  const upright = (triangle: Corner[]) =>
    new Set(triangle.map((corner) => corner[0])).size === 1 ||
    new Set(triangle.map((corner) => corner[2])).size === 1;
  const over = (triangle: Corner[], w: number, s: number, e: number, n: number) =>
    triangle.every(([x, , z]) => x >= w && x <= e && -z >= s && -z <= n);
  const cast = trianglesOf(casterOf(layer, NO_ROOFS, NONE));

  it('over the building every triangle is a flat top or an upright wall: no slope from cell to cell', () => {
    const house = cast.filter((triangle) => over(triangle, 0, 0, 4, 4));
    expect(house.length).toBeGreaterThan(0);
    expect(house.every((triangle) => flat(triangle) || upright(triangle))).toBe(true);
  });

  it('its rough top casts from one flat level', () => {
    const tops = cast.filter((triangle) => over(triangle, 0, 0, 4, 4) && flat(triangle));
    const levels = new Set(tops.map((triangle) => triangle[0]?.[1]));
    expect(levels.size).toBe(1);
    const [level] = [...levels];
    expect(level).toBeGreaterThan(6);
    expect(level).toBeLessThan(6.45);
  });

  it('its walls reach from its top down to the ground beside it, all round it', () => {
    const walls = cast.filter((triangle) => over(triangle, 0, 0, 4, 4) && !flat(triangle));
    // 8 cells a side, two triangles a cell, four sides.
    expect(walls).toHaveLength(8 * 2 * 4);
    const ys = walls.flat().map((corner) => corner[1]);
    expect(Math.min(...ys)).toBe(0);
    expect(Math.max(...ys)).toBeGreaterThan(6);
  });

  it('a tree is one smooth surface, as the map reads it: no wall between its rough cells', () => {
    const tree = cast.filter((triangle) => over(triangle, 9, 9, 13, 13));
    expect(tree.length).toBeGreaterThan(0);
    expect(tree.some((triangle) => !flat(triangle))).toBe(true);
    // A smooth surface has no upright triangle: every one of its triangles covers ground.
    const covers = ([a, b, c]: Corner[]) =>
      a !== undefined &&
      b !== undefined &&
      c !== undefined &&
      Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) > 0;
    expect(tree.every(covers)).toBe(true);
  });

  it('the catcher is the caster’s own tiling: flat on the building, and every caster top lies on it', () => {
    const catcher = catcherOf(layer, NONE);
    expect(cellsCast(catcher)).toBe(SIDE * SIDE);
    const house = trianglesOf(catcher).filter((triangle) => over(triangle, 0, 0, 4, 4));
    expect(house.every(flat)).toBe(true);
    const corners = new Set(cornersOf(catcher));
    const tops = cast.filter((triangle) => !upright(triangle)).flat();
    expect(tops.every((corner) => corners.has(corner.join(',')))).toBe(true);
  });

  it('a drawn roof on the building takes its blocks out: the model casts its own', () => {
    const roof = { outline: box(0, 0, 4, 4), topM: 6 };
    const left = trianglesOf(casterOf(layer, drawnOf(roof), NONE));
    expect(left.filter((triangle) => over(triangle, 0, 0, 4, 4))).toHaveLength(0);
    expect(left.filter((triangle) => over(triangle, 9, 9, 13, 13)).length).toBeGreaterThan(0);
  });

  it.each([
    ['the bare ground of a hill, however high over the datum, casts nothing', 0, false],
    ['what stands under a metre over its ground is the ground', 0.9, false],
    ['a wall a metre over its ground casts', 1.1, true],
  ])('%s', (_, overM, casts) => {
    // Ground 12 m over the datum, and one 2 m square standing `overM` over it.
    const hill = gridOf((e, n) => 12 + (within(e, n, 2, 2, 4, 4) ? overM : 0));
    expect(cellsCast(casterOf(layerOf(hill), NO_ROOFS, NONE)) > 0).toBe(casts);
  });

  it('a layer leaves out the ground another layer covers, in the caster and the catcher', () => {
    const [skipping] = shadeLayersOf(
      [{ grid, skip: { west: -1, south: -1, east: 5, north: 5 } }],
      [building],
    );
    if (skipping === undefined) throw new Error('no layer');
    const left = trianglesOf(casterOf(skipping, NO_ROOFS, NONE));
    expect(left.filter((triangle) => over(triangle, -1, -1, 5, 5))).toHaveLength(0);
    expect(cellsCast(catcherOf(skipping, NONE))).toBe(SIDE * SIDE - 12 * 12);
  });
});

/**
 * A grid no drawn roof can cut is not built again when a roof moves: its caster takes the same
 * cuts each time (the review's finding on the caster's cost).
 */
describe('the drawn roofs as one layer’s caster needs them', () => {
  const house = gridOf((e, n) => (within(e, n, 0, 0, 4, 4) ? 6 : 0));
  const roofAt = (west: number) => drawnOf({ outline: box(west, 0, west + 4, 4), topM: 6 });
  const sharp = layerOf(house);
  const [far] = shadeLayersOf(
    [{ grid: house, skip: { west: -3, south: -3, east: 9, north: 9 } }],
    [],
  );
  if (far === undefined) throw new Error('no layer');

  it.each([
    ['a roof on the layer’s own ground: the roofs themselves', sharp, 0, NONE, true],
    [
      'a roof wholly on ground a sharper grid covers: none, the same object each time',
      far,
      0,
      NONE,
      false,
    ],
    ['a roof whose cut reaches past that ground: the roofs', far, 4.5, NONE, true],
    ['a roof off the grid altogether: none', sharp, 40, NONE, false],
    [
      'lined up, the grid and its covered ground move with the map',
      far,
      3,
      { east: 3, north: 0, lift: 0 },
      false,
    ],
  ])('%s', (_, layer, west, lineUp, cuts) => {
    const drawn = roofAt(west);
    const taken = shadeCutsFor(layer, drawn, lineUp);
    expect(taken === drawn).toBe(cuts);
    if (!cuts) expect(taken).toBe(shadeCutsFor(layer, roofAt(west + 0.1), lineUp));
  });

  it('with those cuts a far layer casts just what it casts with the roofs', () => {
    const drawn = roofAt(0);
    expect(casterOf(far, shadeCutsFor(far, drawn, NONE), NONE)).toEqual(casterOf(far, drawn, NONE));
  });
});
