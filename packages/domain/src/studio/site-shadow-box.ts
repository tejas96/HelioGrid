import type { GroundBox } from './ground';

/** The roofs' ground and their tallest top, in metres on the site's ground. */
export interface RoofsBox extends GroundBox {
  readonly tallestM: number;
}

/** A square of the ground round a middle: where the sun's shadows fall. */
export interface ShadowBox {
  readonly east: number;
  readonly north: number;
  readonly halfM: number;
}

/**
 * With no scan, the roofs' own box with room for their tallest shadow round it, within these, so
 * the shadow map's pixels are spent on the house and its walls stay smooth.
 */
const HALF_MIN_M = 12;
const HALF_MAX_M = 60;
const ROOM_M = 4;

/**
 * Where the sun's shadows fall (`T-M05-002`, S2.5, H14): the whole scan, so a far neighbour's
 * shadow reaches the house as the chart says it does; with no scan, round the roofs; with neither,
 * round the pin. The scan's box is where the scene draws it — moved with the map's line-up.
 */
export function shadowBoxOf(roofs: RoofsBox | null, scan: GroundBox | null): ShadowBox {
  if (scan !== null) {
    return {
      east: (scan.west + scan.east) / 2,
      north: (scan.south + scan.north) / 2,
      halfM: Math.max(scan.east - scan.west, scan.north - scan.south) / 2,
    };
  }
  if (roofs === null) return { east: 0, north: 0, halfM: HALF_MAX_M };
  const halfM =
    Math.hypot(roofs.east - roofs.west, roofs.north - roofs.south) / 2 + roofs.tallestM + ROOM_M;
  return {
    east: (roofs.west + roofs.east) / 2,
    north: (roofs.south + roofs.north) / 2,
    halfM: Math.min(HALF_MAX_M, Math.max(HALF_MIN_M, halfM)),
  };
}
