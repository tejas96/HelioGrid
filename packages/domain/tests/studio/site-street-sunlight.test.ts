import { describe, expect, it } from 'vitest';
import type { HeightGrid } from '../../src/studio/site-data';
import { streetBoxOf, streetSunlightOf } from '../../src/studio/site-street-sunlight';
import { SUN_EYE_M, skyLightOf, sunBlockersOf } from '../../src/studio/site-sun-blockers';
import { sunSharesOf, yearSunSamples } from '../../src/studio/site-sunlight';

/**
 * Sunlight on the whole street (`T-M05-002`, S2.6, H8): each metre of the scan worked out by the one
 * shade model the roofs and the chart read — an eye just over the model's own height there — so the
 * street, a roof's number and the chart cannot disagree.
 */
const SANGLI = { latitude: 16.85, longitude: 74.58 };
/** Flat ground 60 m a side, a quarter metre a cell, with a 10 m block in its middle. */
function siteGrid(): HeightGrid {
  const stepM = 0.25;
  const cols = 240;
  const heights = new Float32Array(cols * cols);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const east = -30 + (col + 0.5) * stepM;
      const north = -30 + (row + 0.5) * stepM;
      heights[row * cols + col] = Math.abs(east) < 5 && Math.abs(north) < 5 ? 10 : 0;
    }
  }
  return { west: -30, south: -30, stepM, cols, rows: cols, heights };
}
const grid = siteGrid();
const blockers = sunBlockersOf({
  areas: [{ grid, surround: grid }],
  lineUp: { east: 0, north: 0, lift: 0 },
  cuts: [],
  drawn: { prisms: [], faces: [] },
  far: null,
  sky: skyLightOf(0.3),
});
const samples = yearSunSamples(SANGLI, 2026);

describe('the street’s box', () => {
  it.each([
    [
      'the whole scan, a metre a cell',
      null,
      { west: -30, south: -30, cellM: 1, cols: 60, rows: 60 },
    ],
    [
      'a weak phone: the roofs’ box alone, with a metre round it',
      { west: -2.5, east: 2.5, south: -1.5, north: 1.5 },
      { west: -3.5, south: -2.5, cellM: 1, cols: 7, rows: 5 },
    ],
  ] as const)('%s', (_, roofs, box) => {
    expect(streetBoxOf([grid], roofs)).toEqual(box);
  });

  it('no scan: no box', () => {
    expect(streetBoxOf([], null)).toBeNull();
  });
});

describe('sunlight on the street', () => {
  const box = { west: -12, south: -12, cellM: 1, cols: 24, rows: 24 };
  const band = streetSunlightOf(blockers, box, 0, box.rows, samples);
  const shareAt = (east: number, north: number) =>
    band.shares[Math.floor(north - box.south) * box.cols + Math.floor(east - box.west)] ??
    Number.NaN;

  it('each metre is the shade model’s own share, from an eye just over its height there', () => {
    const eyes = [
      { east: -9.5, north: -9.5, height: SUN_EYE_M },
      { east: 0.5, north: 0.5, height: 10 + SUN_EYE_M },
      { east: 0.5, north: 7.5, height: SUN_EYE_M },
    ];
    const kernel = sunSharesOf(blockers, eyes, samples);
    // Kept as 32-bit floats, as the page's texture takes them.
    for (const [i, eye] of eyes.entries()) {
      expect(shareAt(eye.east, eye.north)).toBeCloseTo(kernel[i] ?? 0, 6);
    }
  });

  it('the block’s top keeps the most; the ground north of it, in its shade at noon, less than open ground', () => {
    expect(shareAt(0.5, 0.5)).toBeGreaterThan(shareAt(-9.5, -9.5));
    expect(shareAt(0.5, 6.5)).toBeLessThan(shareAt(0.5, -9.5));
  });

  it('a band works only its rows, in the box’s order', () => {
    const part = streetSunlightOf(blockers, box, 10, 4, samples);
    expect([part.fromRow, part.rows, part.shares.length]).toEqual([10, 4, 4 * box.cols]);
    expect(Array.from(part.shares)).toEqual(
      Array.from(band.shares.slice(10 * box.cols, 14 * box.cols)),
    );
  });

  it('past the scan: no share', () => {
    const outside = streetSunlightOf(
      blockers,
      { west: 40, south: 40, cellM: 1, cols: 2, rows: 1 },
      0,
      1,
      samples,
    );
    expect(Array.from(outside.shares).every(Number.isNaN)).toBe(true);
  });
});
