import { buildingsOf } from '../../src/studio/roof-buildings';
import type { SiteBuilding } from '../../src/studio/site-data';
import { scanFitsOf } from '../../src/studio/site-scan-fit';
import type { designOf } from './roof-meet-support';
import { type boxOf, gridOf, inBox } from './site-support';

/** A scan where each true building is a block `heightM` high on flat ground. */
export function scanOf(
  blocks: readonly { readonly ring: ReturnType<typeof boxOf>; readonly heightM: number }[],
) {
  const inside = blocks.map((block) => {
    const [sw, , ne] = block.ring;
    return {
      at: inBox(sw?.east ?? 0, sw?.north ?? 0, ne?.east ?? 0, ne?.north ?? 0),
      heightM: block.heightM,
    };
  });
  const grid = gridOf(120, 0.25, (point) => inside.find((one) => one.at(point))?.heightM ?? 0);
  const buildings: SiteBuilding[] = blocks.map((block) => ({
    outline: block.ring,
    groundM: 0,
    heightM: null,
    floorsAbove: null,
  }));
  return {
    grids: { areas: [{ grid, surround: grid }], buildings },
    outlines: buildings.map((b) => b.outline),
  };
}

const NO_LINE_UP = { east: 0, north: 0, lift: 0 };

export const fitsFor = (
  design: ReturnType<typeof designOf>,
  scan: ReturnType<typeof scanOf>,
  lineUp = NO_LINE_UP,
) =>
  scanFitsOf({
    buildings: buildingsOf(design).map((building) => ({
      ground: building.roofs.map((i) => design.roofs[i] as (typeof design.roofs)[number]),
      members: building.members.map((i) => design.roofs[i] as (typeof design.roofs)[number]),
    })),
    outlines: scan.outlines,
    grids: scan.grids,
    lineUp,
  });
