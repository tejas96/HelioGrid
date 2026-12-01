import { describe, expect, it } from 'vitest';
import {
  type RoofSunlight,
  sunlightKeyAt,
  sunlightKeyOf,
  sunYieldOf,
} from '../../src/studio/site-sun-shown';

/**
 * The Sunlight key (`T-M05-002`, roof step S1.3, H10): its ends are the site's own lowest and
 * highest share, rounded out to the whole per cent, and each metre's colour sits between them —
 * so a 30 % spot and a 60 % spot never look alike.
 */

const roof = (...shares: number[]): RoofSunlight => ({
  cellM: 1,
  cells: shares.map((share, i) => ({ east: i, north: 0, share })),
});

describe('the Sunlight key’s ends', () => {
  it.each([
    ['no sunlight yet', null, null],
    ['no metres on any roof', { a: roof() }, null],
    ['one metre: both ends at it', { a: roof(0.73) }, { low: 0.73, high: 0.73 }],
    [
      'across every roof: a deep shade and a half shade',
      { a: roof(0.3, 0.45), b: roof(0.6) },
      { low: 0.3, high: 0.6 },
    ],
    [
      'rounded out to the whole per cent, so every metre lies inside',
      { a: roof(0.304, 0.996) },
      { low: 0.3, high: 1 },
    ],
    [
      'a whole per cent stays itself, whatever the float',
      { a: roof(0.05, 0.07) },
      { low: 0.05, high: 0.07 },
    ],
  ] as const)('%s', (_, sunlight, key) => {
    expect(sunlightKeyOf(sunlight)).toEqual(key);
  });
});

describe('the key over the whole street (S2.6, S1.3)', () => {
  it.each([
    [
      'the street’s deep shade and full sun widen the roofs’ ends',
      [0.125, Number.NaN, 0.875],
      { low: 0.12, high: 0.88 },
    ],
    ['metres not worked yet count for nothing', [Number.NaN, Number.NaN], { low: 0.3, high: 0.6 }],
    ['a street inside the roofs’ ends leaves them', [0.4, 0.5], { low: 0.3, high: 0.6 }],
  ] as const)('%s', (_, street, key) => {
    expect(sunlightKeyOf({ a: roof(0.3, 0.6) }, Float32Array.from(street))).toEqual(key);
  });

  it('a street alone, before the roofs’ answer', () => {
    expect(sunlightKeyOf(null, Float32Array.from([0.25, 0.75]))).toEqual({ low: 0.25, high: 0.75 });
  });
});

describe('a metre’s place on the key', () => {
  const key = { low: 0.3, high: 0.6 };
  it.each([
    ['the lowest at the shade end', 0.3, 0],
    ['the middle in the middle', 0.45, 0.5],
    ['the highest at the sun end', 0.6, 1],
    ['below the key held at its end', 0.2, 0],
    ['above the key held at its end', 0.7, 1],
  ])('%s', (_, share, at) => {
    expect(sunlightKeyAt(key, share)).toBeCloseTo(at, 9);
  });

  it('a key with one value colours every metre at the sun end', () => {
    expect(sunlightKeyAt({ low: 0.73, high: 0.73 }, 0.73)).toBe(1);
  });
});

describe('a share of the year’s sun in kWh per kWp, before system losses (S2.6, R20)', () => {
  it.each([
    ['full sun: the place’s whole yield', 1, 1754, 1754],
    ['91 %: its share, to the whole kWh', 0.91, 1754, 1596],
    ['no sun', 0, 1754, 0],
    ['no yield for the place: none', 0.91, null, null],
  ] as const)('%s', (_, share, yieldPerKwp, kwh) => {
    expect(sunYieldOf(share, yieldPerKwp)).toBe(kwh);
  });
});
