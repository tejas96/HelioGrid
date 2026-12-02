import { describe, expect, it } from 'vitest';
import { shadowBoxOf } from '../../src/studio/site-shadow-box';

/**
 * Where the sun's shadows fall (`T-M05-002`, S2.5, H14): over the whole scan where there is one,
 * so a tall neighbour 80 m away shades the house as the chart says; round the roofs where there is
 * none, as tight as their tallest shadow needs.
 */
const ROOFS = { west: -5, east: 5, south: -4, north: 4, tallestM: 9 };
const SCAN = { west: -100, east: 100, south: -90, north: 110 };

describe('the shadows’ box', () => {
  it.each([
    ['a scan: its whole square, round its middle', ROOFS, SCAN, { east: 0, north: 10, halfM: 100 }],
    [
      'a scan lined up east: the box goes with it',
      ROOFS,
      { ...SCAN, west: -97, east: 103 },
      { east: 3, north: 10, halfM: 100 },
    ],
    [
      'no scan: the roofs, their tallest and room round',
      ROOFS,
      null,
      { east: 0, north: 0, halfM: 6.4 + 9 + 4 },
    ],
    [
      'no scan, a small low roof: never under 12 m',
      { ...ROOFS, west: -1, east: 1, south: -1, north: 1, tallestM: 2 },
      null,
      { east: 0, north: 0, halfM: 12 },
    ],
    [
      'no scan, a wide tall block: never over 60 m',
      { ...ROOFS, west: -60, east: 60, tallestM: 40 },
      null,
      { east: 0, north: 0, halfM: 60 },
    ],
    ['nothing yet: round the pin', null, null, { east: 0, north: 0, halfM: 60 }],
  ] as const)('%s', (_, roofs, scan, box) => {
    const shown = shadowBoxOf(roofs, scan);
    expect(shown.east).toBeCloseTo(box.east, 5);
    expect(shown.north).toBeCloseTo(box.north, 5);
    expect(shown.halfM).toBeCloseTo(box.halfM, 1);
  });

  it('a tall neighbour 80 m from the house stands inside the box (Q-S28)', () => {
    const box = shadowBoxOf(ROOFS, SCAN);
    expect(80).toBeLessThan(box.east + box.halfM);
  });
});
