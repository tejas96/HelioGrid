import { describe, expect, it } from 'vitest';
import type { GroundPoint } from '../../src/studio/ground';
import { sunTakenMostOf, sunTakenOf } from '../../src/studio/objects-best-spot';

/**
 * The Sun label's share (`T-M05-003`, frames 14 and 15): the most of any one roof's yearly sun a
 * thing takes — a thing on its roof, a tree on the ground beside it, a find — where only the part
 * of it above a roof's top can shade that roof.
 */
const square = (west: number, south: number, size: number): GroundPoint[] => [
  { east: west, north: south },
  { east: west + size, north: south },
  { east: west + size, north: south + size },
  { east: west, north: south + size },
];
/** Sangli, where the sun stands in the south most of the year. */
const PLACE = { latitude: 16.84, longitude: 74.6 };
const ROOF = { outline: square(0, 0, 10), topM: 9 };
const thing = (at: GroundPoint, topM: number) => ({
  at,
  halfWidth: 0.5,
  halfDepth: 0.5,
  topM,
  place: PLACE,
  year: 2026,
});

describe('the share of a roof’s sun a thing takes', () => {
  it('a thing on its roof takes what its own height casts on that roof', () => {
    const tank = thing({ east: 5, north: 5 }, 9 + 1.5);
    const own = sunTakenOf({ ...tank, heightM: 1.5, keepClearM: 0, roof: ROOF.outline });
    expect(own).toBeGreaterThan(0);
    expect(sunTakenMostOf({ ...tank, roofs: [ROOF] })).toBeCloseTo(own, 9);
  });

  it.each([
    ['as tall as the roof', 9, 0],
    ['under the roof’s top', 6, 0],
  ])('a tree south of the roof %s takes none of its sun', (_, topM, share) => {
    expect(sunTakenMostOf({ ...thing({ east: 5, north: -2 }, topM), roofs: [ROOF] })).toBe(share);
  });

  it('a tree south of the roof that stands over its top takes some, more as it grows', () => {
    const at = { east: 5, north: -2 };
    const low = sunTakenMostOf({ ...thing(at, 13), roofs: [ROOF] });
    const tall = sunTakenMostOf({ ...thing(at, 17), roofs: [ROOF] });
    expect(low).toBeGreaterThan(0);
    expect(tall).toBeGreaterThan(low);
  });

  it('of two roofs, the share is the one it shades most; with no roof, none', () => {
    const at = { east: 5, north: -2 };
    const high = { outline: square(0, 0, 10), topM: 15 };
    const both = sunTakenMostOf({ ...thing(at, 13), roofs: [high, ROOF] });
    expect(both).toBeCloseTo(sunTakenMostOf({ ...thing(at, 13), roofs: [ROOF] }), 9);
    expect(sunTakenMostOf({ ...thing(at, 13), roofs: [] })).toBe(0);
  });
});
