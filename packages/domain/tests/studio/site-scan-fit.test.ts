import { describe, expect, it } from 'vitest';
import type { SiteBuilding } from '../../src/studio/site-data';
import { scanFitsOf } from '../../src/studio/site-scan-fit';
import { SANGLI_LINE_UP, SANGLI_OUTLINES, SANGLI_ROOFS } from './sangli-scan-fixture';
import { gridOf } from './site-support';

/**
 * The scan's fit tells the truth (`T-M05-002`, A8): a roof that lies on its building where it
 * stands is never "beyond reach"; that is said only when it lies under half on any scan building
 * and the cover still grows at the 5 m edge.
 */
const buildings: SiteBuilding[] = SANGLI_OUTLINES.map((outline) => ({
  outline: [...outline],
  groundM: 0,
  heightM: null,
  floorsAbove: null,
}));
const grid = gridOf(120, 0.5, () => 0);
const grids = { areas: [{ grid, surround: grid }], buildings };

const fitOf = (roof: (typeof SANGLI_ROOFS)[number]) => {
  const drawn = [{ ground: [roof], members: [roof] }];
  const [fit] = scanFitsOf({
    buildings: drawn,
    outlines: SANGLI_OUTLINES,
    grids,
    lineUp: SANGLI_LINE_UP,
  });
  return fit;
};

describe('beyond reach, on the Sangli test case', () => {
  it.each([
    ['roof 1, 83 % on the big outline', SANGLI_ROOFS[0]],
    ['roof 2, 96 % on it', SANGLI_ROOFS[1]],
  ])('%s is not beyond reach', (_why, roof) => {
    expect(fitOf(roof)?.beyondReach).toBe(false);
  });
});
