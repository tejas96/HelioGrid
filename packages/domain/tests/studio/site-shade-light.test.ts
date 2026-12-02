import { describe, expect, it } from 'vitest';
import { shadeFieldOf } from '../../src/studio/site-shade-field';
import {
  fieldLightAt,
  pictureLightAt,
  shadeHighestOf,
  shadeLightOf,
  shadeTopAt,
  sunWayOf,
} from '../../src/studio/site-shade-light';
import { skylineAt, skylineAtBearing } from '../../src/studio/site-skyline';
import { blockersOver, gridOf, inBox } from './site-support';

/**
 * The sun's light on the shade field (`T-M05-002`, I4): the shade's top over a spot, the light on
 * it by its own height, soft at a shadow's edge by the sun's own width — and the march that passes
 * a stretch which cannot shade, as the scene's shader does.
 */

const FLAT = 0;
/** A wall 6 m high from 2 m to 3 m south of the pin, right across. */
const wall = (p: { east: number; north: number }) => (inBox(-30, -3, 30, -2)(p) ? 6 : FLAT);
const fieldOver = (heightOf: Parameters<typeof gridOf>[2], size = 60, stepM = 0.25) => {
  const field = shadeFieldOf([gridOf(size, stepM, heightOf)]);
  if (field === null) throw new Error('no field');
  return field;
};
/** The sun in the south (the wall's side), this high. */
const south = (elevationDeg: number) => sunWayOf(180, elevationDeg);

describe('the sun’s light at a spot of the field', () => {
  const field = fieldOver(wall);

  it.each([
    // The wall's north face is at −2; at 45° its 6 m throw 6 m of shade, less the spot's own lift.
    ['just behind the wall', -1.5, 45, 0],
    ['inside the shade’s length', 3.5, 45, 0],
    ['past the shade’s end', 4.5, 45, 1],
    ['far past it', 12, 45, 1],
    // A low sun throws it 6 / tan 20° = 16.5 m.
    ['a low sun: inside the longer shade', 13, 20, 0],
    ['a low sun: past the longer shade', 15.5, 20, 1],
    ['the sunny side of the wall', -6, 45, 1],
  ])('%s', (_, north, elevation, light) => {
    expect(pictureLightAt(field, { east: 0.1, north }, south(elevation))).toBe(light);
  });

  it('the top of the wall is in the sun: a top never shades itself', () => {
    expect(pictureLightAt(field, { east: 0.1, north: -2.5 }, south(45))).toBe(1);
    expect(pictureLightAt(field, { east: 0.1, north: -2.5 }, south(8))).toBe(1);
  });

  it('a spot’s own height decides: over the shade it is lit, under it dark', () => {
    // 2 m behind the wall at 45°, the shade's top stands 4 m up.
    const at = { east: 0.1, north: 0 };
    expect(fieldLightAt(field, { ...at, height: 3.5 }, south(45))).toBe(0);
    expect(fieldLightAt(field, { ...at, height: 4.6 }, south(45))).toBe(1);
  });

  it('the sun right overhead, and a sun from where no map lies, leave every spot lit', () => {
    expect(pictureLightAt(field, { east: 0.1, north: -1.9 }, sunWayOf(180, 90))).toBe(1);
    expect(pictureLightAt(field, { east: 0.1, north: -29.95 }, south(30))).toBe(1);
  });

  it('a shadow’s edge is soft by the sun’s own width: wider the farther its caster stands', () => {
    /** How wide the band between dark and lit is across the shade's end, read each centimetre. */
    const bandOf = (one: ReturnType<typeof fieldOver>, elevation: number, from: number) => {
      let soft = 0;
      for (let north = from; north < from + 4; north += 0.01) {
        const light = pictureLightAt(one, { east: 0.1, north }, south(elevation));
        if (light > 0 && light < 1) soft += 1;
      }
      return soft * 0.01;
    };
    // The 6 m wall at 45°: its edge is 8.5 m off along the ray; the sun's half degree is 0.11 m there.
    const near = bandOf(field, 45, 2);
    // A 40 m tower at 45°: 56 m off along the ray, 0.74 m of soft edge.
    const tower = fieldOver((p) => (inBox(-30, -32, 30, -31)(p) ? 40 : FLAT), 80);
    const far = bandOf(tower, 45, 6.5);
    expect(near).toBeGreaterThan(0.05);
    expect(near).toBeLessThan(0.3);
    expect(far).toBeGreaterThan(near * 3);
    expect(far).toBeLessThan(1.5);
  });

  it('the shade’s top at a spot: the caster’s height less the sun’s rise over the way to it', () => {
    // 2 m behind the wall's north face at 45°: its 6 m edge is 2.1 m off, so the shade tops 3.9 m up.
    const top = shadeTopAt(field, { east: 0.1, north: 0 }, south(45));
    expect(top.topM).toBeGreaterThan(3.7);
    expect(top.topM).toBeLessThan(4);
    expect(top.awayM).toBeGreaterThan(2);
    expect(top.awayM).toBeLessThan(2.5);
    // A spot level with the shade's top sees half the sun's disc.
    expect(shadeLightOf(top.topM, top, south(45).rise)).toBeCloseTo(0.5, 9);
  });
});

describe('the march passes a stretch that cannot shade', () => {
  it('with the highest of each block it finds the same top at every spot, on a field no block divides', () => {
    // A tower, a tree and rough ground on a field 203 by 131 cells: 8 divides neither side. Two
    // walls one cell thick stand in the last cell of a block toward the far edges, with open
    // ground past them — where a block read out of its place passes the one stretch that holds
    // the wall, and nothing else high makes it read.
    const rough = (p: { east: number; north: number }) =>
      ((Math.round(p.east * 4) * 7 + Math.round(p.north * 4) * 13) % 9) / 20;
    const heightOf = (p: { east: number; north: number }) => {
      const wall = (p.north > 13.75 && p.north < 14) || (p.east > 22.75 && p.east < 23);
      if (wall) return 6;
      if (inBox(-21, -14, -18, 14)(p)) return 9;
      return Math.hypot(p.east - 4, p.north + 6) < 2 ? 5 + rough(p) : rough(p);
    };
    const cols = 203;
    const rows = 131;
    const heights = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        heights[r * cols + c] = heightOf({
          east: -25 + (c + 0.5) * 0.25,
          north: -16 + (r + 0.5) * 0.25,
        });
      }
    }
    const field = shadeFieldOf([{ west: -25, south: -16, stepM: 0.25, cols, rows, heights }]);
    if (field === null) throw new Error('no field');
    const highest = shadeHighestOf(field);
    expect(highest).toMatchObject({ cols: 26, rows: 17, blockCells: 8 });
    const suns = [
      [0, 3],
      [90, 3],
      [70, 6],
      [124, 20],
      [180, 45],
      [237, 12],
      [300, 30],
      [10, 3],
    ] as const;
    // A grid of spots, and a line of them a tenth of a metre apart each way: every place a stretch
    // can begin against the blocks.
    const spots = [
      ...Array.from({ length: 37 }, (_, c) => -24.9 + c * 1.37).flatMap((east) =>
        Array.from({ length: 29 }, (_, r) => ({ east, north: -15.9 + r * 1.13 })),
      ),
      ...Array.from({ length: 300 }, (_, k) => ({ east: 0.1, north: -15.9 + k * 0.1 })),
      ...Array.from({ length: 480 }, (_, k) => ({ east: -24.9 + k * 0.1, north: 0.1 })),
    ];
    const read = suns.length * spots.length;
    for (const [azimuth, elevation] of suns) {
      const sun = sunWayOf(azimuth, elevation);
      for (const at of spots) {
        expect([azimuth, at, shadeTopAt(field, at, sun, highest)]).toEqual([
          azimuth,
          at,
          shadeTopAt(field, at, sun),
        ]);
      }
    }
    expect(read).toBeGreaterThan(5000);
  });
});

describe('the picture’s shade and the numbers read one map', () => {
  it('a spot is dark on the picture when the sun stands under its skyline, lit when over it', () => {
    // A neighbour 12 m high south-east of a 3 m roof, and a tree's crown 7 m up south-west of it.
    const heightOf = (p: { east: number; north: number }) => {
      if (inBox(6, -14, 16, -6)(p)) return 12;
      return Math.hypot(p.east + 9, p.north + 9) < 2.5 ? 7 : 0;
    };
    const grid = gridOf(80, 0.25, heightOf);
    const blockers = blockersOver(grid);
    const field = shadeFieldOf([grid]);
    if (field === null) throw new Error('no field');
    const eye = { east: 0.125, north: 0.125, height: 3 };
    const skyline = skylineAt(blockers, eye);
    /** The sun a few degrees under and over the skyline at each bearing that has one. */
    const suns = Array.from({ length: 41 }, (_, k) => 100 + k * 4).flatMap((bearing) => {
      const edge = skylineAtBearing(skyline, bearing);
      return edge < 4 ? [] : [-3, 3].map((off) => ({ bearing, off, elevation: edge + off }));
    });
    const agreed = suns.length;
    for (const { bearing, off, elevation } of suns) {
      const light = fieldLightAt(field, eye, sunWayOf(bearing, elevation));
      expect([bearing, off, light]).toEqual([bearing, off, off < 0 ? 0 : 1]);
    }
    expect(agreed).toBeGreaterThan(20);
  });
});
