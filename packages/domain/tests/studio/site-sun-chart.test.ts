import { describe, expect, it } from 'vitest';
import type { HeightGrid } from '../../src/studio/site-grid';
import { chartEyeOf } from '../../src/studio/site-sun-blockers';
import { sunChartOf } from '../../src/studio/site-sun-chart';
import { sunChartRoofOf } from '../../src/studio/site-sun-shown';
import { blockersOver } from './site-support';

/**
 * The sun chart (`T-M05-002`, part g, board G10): a wall south of the roof shades the winter sun
 * at noon in India and never June's, which crosses to the north; far hills shade sunrise and sunset.
 */

const SANGLI = { latitude: 16.85, longitude: 74.58 };
const STEP = 0.5;
const SIDE = 160;

/** 80 m of flat ground about the roof, with a 20 m wall from 5 m to 10 m south of it. */
function wallSouth(heightM: number): HeightGrid {
  const heights = new Float32Array(SIDE * SIDE);
  for (let r = 0; r < SIDE; r += 1) {
    const north = -40 + (r + 0.5) * STEP;
    for (let c = 0; c < SIDE; c += 1) {
      if (north > -10 && north < -5) heights[r * SIDE + c] = heightM;
    }
  }
  return { west: -40, south: -40, stepM: STEP, cols: SIDE, rows: SIDE, heights };
}

const ROOF = [
  { east: -2, north: -2 },
  { east: 2, north: -2 },
  { east: 2, north: 2 },
  { east: -2, north: 2 },
];

/** The chart from a roof's middle on a model of `grid`, with `roofs` drawn (the first is read). */
function chartOver(
  grid: HeightGrid,
  roofs: readonly { readonly corners: typeof ROOF; readonly topM: number }[],
  farDeg: number | null = null,
) {
  const far =
    farDeg === null
      ? null
      : { stepDeg: 2, elevationsDeg: Array.from({ length: 180 }, () => farDeg) };
  const blockers = blockersOver(grid, roofs, { far });
  const eye = chartEyeOf(blockers, 0, roofs[0]?.corners ?? ROOF, { east: 0, north: 0 });
  if (eye === null) throw new Error('no eye');
  return sunChartOf({
    blockers,
    eye,
    place: SANGLI,
    timeZone: 'Asia/Kolkata',
    nowMs: Date.UTC(2026, 10, 26, 6),
  });
}

const chartOf = (heightM: number, farDeg: number | null) =>
  chartOver(wallSouth(heightM), [{ corners: ROOF, topM: 3 }], farDeg);
const dayOf = (chart: ReturnType<typeof chartOf>, key: string) =>
  chart.days.find((day) => day.key === key);

describe('the sun chart', () => {
  it('a tall wall to the south shades the winter noon', () => {
    const december = dayOf(chartOf(20, null), 'december');
    const noon = december?.shade.find((s) => s.from.hour <= 12 && s.to.hour >= 12);
    expect(noon).toBeDefined();
  });

  it('June’s sun crosses to the north of Sangli: the same wall never shades it', () => {
    expect(dayOf(chartOf(20, null), 'june')?.shade).toEqual([]);
  });

  it('with no wall and no hills, no day has shade', () => {
    expect(chartOf(0, null).days.every((day) => day.shade.length === 0)).toBe(true);
  });

  it('far hills 10° high shade each day’s sunrise and sunset', () => {
    const march = dayOf(chartOf(0, 10), 'march');
    expect(march?.shade.length).toBe(2);
    expect(march?.shade[0]?.from.hour).toBe(6);
    expect(march?.shade[1]?.to.hour).toBe(18);
  });

  it('marks the whole hours of the site’s clock, half an hour off UTC in India', () => {
    const june = dayOf(chartOf(0, null), 'june');
    const hours = june?.curve.filter((point) => point.onHour).length ?? 0;
    expect(hours).toBeGreaterThanOrEqual(12);
  });

  it('a roof drawn lower than the scan’s building looks from the roof as drawn, its own building cut out', () => {
    const heights = new Float32Array(SIDE * SIDE);
    for (let r = 0; r < SIDE; r += 1) {
      for (let c = 0; c < SIDE; c += 1) {
        const east = -40 + (c + 0.5) * STEP;
        const north = -40 + (r + 0.5) * STEP;
        if (Math.abs(east) < 4.5 && Math.abs(north) < 4.5) heights[r * SIDE + c] = 20;
      }
    }
    const grid = { west: -40, south: -40, stepM: STEP, cols: SIDE, rows: SIDE, heights };
    const corners = ROOF.map((p) => ({ east: p.east * 2, north: p.north * 2 }));
    const chart = chartOver(grid, [{ corners, topM: 14 }]);
    expect(chart.days.every((day) => day.shade.length === 0)).toBe(true);
  });
});

describe('the roof the chart is seen from (H6)', () => {
  it.each([
    ['LiDAR: the roof its height slider sets', true, 2, [1, 2], 3, 2],
    ['LiDAR, no slider: the first picked', true, null, [1, 2], 3, 1],
    ['LiDAR, nothing picked: the open sheet’s', true, null, [], 3, 3],
    ['LiDAR, nothing picked, no sheet: the first roof', true, null, [], null, 0],
    ['no LiDAR: a pick left over is not read, the sheet’s is', false, 2, [1], 3, 3],
    ['no LiDAR, no sheet: the first roof', false, null, [], null, 0],
  ] as const)('%s', (_, lidarOn, heightRoof, picked, sheetRoof, roof) => {
    const sheet = sheetRoof === null ? null : { roof: sheetRoof };
    const slider = heightRoof === null ? null : { index: heightRoof };
    expect(sunChartRoofOf({ lidarOn, heightRoof: slider, picked, sheet })).toBe(roof);
  });
});
