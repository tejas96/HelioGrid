import { describe, expect, it } from 'vitest';
import { cleanHeightsOf, groundHeightAt } from '../../src/studio/site-blocks';
import type { HeightGrid, SiteBuilding } from '../../src/studio/site-data';
import { heightAt } from '../../src/studio/site-grid';
import { heightLevelsOf } from '../../src/studio/site-roof-fit';

/**
 * The height map made into clean blocks for the 3D view's shadows (`T-M05-002`, I4): each
 * building's cells at their level's middle, its wall's slope on its ground, and what is no
 * building left as the map reads it.
 */

const STEP_M = 0.5;
const SIDE = 80;
/** A grid 40 m a side from (-10, -10), each cell's height from its middle. */
function gridOf(at: (east: number, north: number) => number): HeightGrid {
  const heights = new Float32Array(SIDE * SIDE);
  for (let r = 0; r < SIDE; r += 1) {
    for (let c = 0; c < SIDE; c += 1) {
      heights[r * SIDE + c] = at(-10 + (c + 0.5) * STEP_M, -10 + (r + 0.5) * STEP_M);
    }
  }
  return { west: -10, south: -10, stepM: STEP_M, cols: SIDE, rows: SIDE, heights };
}
const within = (e: number, n: number, w: number, s: number, ea: number, no: number) =>
  e >= w && e < ea && n >= s && n < no;
const box = (west: number, south: number, east: number, north: number) => [
  { east: west, north: south },
  { east, north: south },
  { east, north },
  { east: west, north },
];
const buildingOf = (outline: ReturnType<typeof box>, groundM = 0): SiteBuilding => ({
  outline,
  groundM,
  heightM: null,
  floorsAbove: null,
});
/** A height that wobbles a few centimetres from cell to cell, as a scan's does. */
const rough = (e: number, n: number) => ((Math.round(e * 4) * 7 + Math.round(n * 4) * 13) % 9) / 20;
const at = (grid: HeightGrid, east: number, north: number) => heightAt(grid, { east, north });

describe('the flat levels an outline’s heights stand at', () => {
  it.each([
    ['no heights', [], []],
    ['one deck: one level, at its middle', [6, 6.1, 6.2, 6.3, 6.4], [6.2]],
    ['a slope running on is one level', [3, 3.4, 3.8, 4.2, 4.6, 5, 5.4], [4.2]],
    [
      'a tower and its annex, 1.5 m apart or more: two levels, the lowest first',
      [8, 8.1, 8.2, 20, 20.1, 20.2],
      [8.1, 20.1],
    ],
  ])('%s', (_, heights, tops) => {
    const levels = heightLevelsOf(heights);
    expect(levels.map((level) => level.topM)).toHaveLength(tops.length);
    levels.forEach((level, i) => {
      expect(level.topM).toBeCloseTo(tops[i] as number, 5);
    });
  });
});

describe('the height map as clean blocks (I4)', () => {
  // One outline over a 20 m tower (west half) and an 8 m annex (east half), each a little rough.
  const outline = box(0, 0, 12, 8);
  const twoDecks = gridOf((e, n) => {
    if (!within(e, n, 0, 0, 12, 8)) return 0;
    return (e < 6 ? 20 : 8) + rough(e, n);
  });
  const { grid: clean, built } = cleanHeightsOf(twoDecks, [buildingOf(outline)]);

  it('each deck stands flat at its own level: no one height for the whole outline', () => {
    const tower = [at(clean, 1.25, 1.25), at(clean, 3.25, 6.25), at(clean, 5.25, 4.25)];
    const annex = [at(clean, 7.25, 1.25), at(clean, 9.25, 6.25), at(clean, 11.25, 4.25)];
    expect(new Set(tower).size).toBe(1);
    expect(new Set(annex).size).toBe(1);
    expect(tower[0]).toBeGreaterThan(20);
    expect(tower[0]).toBeLessThan(20.45);
    expect(annex[0]).toBeGreaterThan(8);
    expect(annex[0]).toBeLessThan(8.45);
  });

  it('a building’s cells are marked as its blocks, the ground round it is not', () => {
    const cell = (east: number, north: number) =>
      built[Math.floor((north + 10) / STEP_M) * SIDE + Math.floor((east + 10) / STEP_M)];
    expect(cell(1.25, 1.25)).toBe(1);
    expect(cell(11.25, 7.25)).toBe(1);
    expect(cell(12.25, 4.25)).toBe(0);
    expect(cell(-5, -5)).toBe(0);
  });

  it('the map itself is left as it came', () => {
    expect(at(twoDecks, 1.25, 1.25)).not.toBe(at(twoDecks, 3.25, 6.25));
  });

  it('with no building on the grid, the grid itself', () => {
    expect(cleanHeightsOf(twoDecks, []).grid).toBe(twoDecks);
    expect(cleanHeightsOf(twoDecks, [buildingOf(box(100, 100, 110, 110))]).grid).toBe(twoDecks);
  });

  it('a yard inside the outline, under a metre above its ground, is no level', () => {
    const withYard = gridOf((e, n) => {
      if (!within(e, n, 0, 0, 12, 8)) return 2;
      return within(e, n, 0, 0, 3, 3) ? 2.4 : 9 + rough(e, n);
    });
    const made = cleanHeightsOf(withYard, [buildingOf(outline, 2)]).grid;
    expect(at(made, 1.25, 1.25)).toBeCloseTo(2.4, 5);
    expect(at(made, 6.25, 6.25)).toBeGreaterThan(9);
  });

  it.each([
    ['the map’s slope down the wall, half a metre out: on the ground', 0.25, 10, 0],
    ['a metre out, still the wall', 0.75, 10, 0],
    ['past a metre: no wall, as the map reads it', 1.25, 10, 10],
    ['a taller neighbour against the wall stays', 0.25, 26, 26],
    ['half a metre over the top is still the wall’s own', 0.25, 20.5, 0],
    ['over that, a neighbour: it stays', 0.25, 20.75, 20.75],
  ])('%s', (_, pastM, heightM, standsM) => {
    // A 20 m block, and one strip of cells east of it standing `heightM`.
    const grid = gridOf((e, n) => {
      if (within(e, n, 0, 0, 12, 8)) return 20;
      return within(e, n, 12, 0, 14, 8) ? heightM : 0;
    });
    const made = cleanHeightsOf(grid, [buildingOf(outline)]).grid;
    expect(at(made, 12 + pastM, 4.25)).toBeCloseTo(standsM, 5);
  });

  it('what is no building keeps the height the map reads: a tree shades a roof too', () => {
    const withTree = gridOf((e, n) => {
      if (within(e, n, 0, 0, 12, 8)) return 20;
      return within(e, n, 20, 20, 23, 23) ? 6 + rough(e, n) : 0;
    });
    const made = cleanHeightsOf(withTree, [buildingOf(outline)]).grid;
    expect(at(made, 21.25, 21.25)).toBe(at(withTree, 21.25, 21.25));
    expect(at(made, 21.75, 22.25)).toBe(at(withTree, 21.75, 22.25));
  });

  it('a cell with no data stays so', () => {
    const holed = gridOf((e, n) => (within(e, n, 2, 2, 3, 3) ? Number.NaN : 20));
    const made = cleanHeightsOf(holed, [buildingOf(outline)]).grid;
    expect(Number.isNaN(at(made, 2.25, 2.25))).toBe(true);
  });

  it('two buildings wall to wall: each cell is its own building’s, never the other’s wall', () => {
    const pair = gridOf((e, n) => {
      if (within(e, n, 0, 0, 6, 8)) return 20;
      return within(e, n, 6, 0, 12, 8) ? 8 : 0;
    });
    const made = cleanHeightsOf(pair, [
      buildingOf(box(0, 0, 6, 8)),
      buildingOf(box(6, 0, 12, 8)),
    ]).grid;
    expect(at(made, 5.75, 4.25)).toBe(20);
    expect(at(made, 6.25, 4.25)).toBe(8);
    const turned = cleanHeightsOf(pair, [
      buildingOf(box(6, 0, 12, 8)),
      buildingOf(box(0, 0, 6, 8)),
    ]).grid;
    expect(at(turned, 5.75, 4.25)).toBe(20);
    expect(at(turned, 6.25, 4.25)).toBe(8);
  });
});

describe('the ground the site stands on', () => {
  const ground = (grid: HeightGrid, buildings: SiteBuilding[], east: number, north: number) =>
    groundHeightAt(cleanHeightsOf(grid, buildings).ground, { east, north });

  it('under a tree, a car and a house the ground is the ground: what stands on it is left out', () => {
    const site = gridOf((e, n) => {
      if (within(e, n, 0, 0, 12, 8)) return 22;
      if (within(e, n, 20, 20, 23, 23)) return 8;
      return within(e, n, -5, -5, -3, -3) ? 3.5 : 2;
    });
    const buildings = [buildingOf(box(0, 0, 12, 8), 2)];
    expect(ground(site, buildings, 6, 4)).toBeCloseTo(2, 5);
    expect(ground(site, buildings, 21.5, 21.5)).toBeCloseTo(2, 5);
    expect(ground(site, buildings, -4, -4)).toBeCloseTo(2, 5);
  });

  it('on a hill each end has its own ground, and between them it runs smoothly', () => {
    const hill = gridOf((e) => (e + 10) * 0.25);
    const west = ground(hill, [], -8, 10);
    const middle = ground(hill, [], 10, 10);
    const east = ground(hill, [], 28, 10);
    expect(west).toBeLessThan(1.5);
    expect(east).toBeGreaterThan(7);
    expect(middle).toBeGreaterThan(west);
    expect(middle).toBeLessThan(east);
  });

  it('a square a building fills takes the mean of the squares that have open ground', () => {
    // The building covers the whole south-west square of the site; the rest stands at 3 m.
    const filled = gridOf((e, n) => (within(e, n, -10, -10, 6, 6) ? 15 : 3));
    const buildings = [buildingOf(box(-10, -10, 6, 6), 3)];
    expect(ground(filled, buildings, -2, -2)).toBeCloseTo(3, 5);
  });

  it('a point off the grid reads the ground at its edge', () => {
    const flat = gridOf(() => 4);
    expect(ground(flat, [], -500, 900)).toBeCloseTo(4, 5);
  });
});
