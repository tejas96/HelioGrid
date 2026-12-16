import type { GroundPoint } from './ground';
import { nearestOnSegment } from './roof-shape';

/**
 * What a tap on the roof marks in the Structure step (`T-M05-005`), one kind at a time: a line of
 * screws (`R13`), the beams below (`R09`, `R12`), two ribs, a lap or a rib (`R15`), and the drains,
 * slab joints and where the house below ends (`E32`). The floor of the roof tapped keeps each, as a
 * person said it; the steel maker reads it there. The tape's own start (`P04`) is the leg plan's two
 * taps, snapped by the same rule.
 */
export const STEEL_TAPS = [
  'screws',
  'beams',
  'ribs',
  'lap',
  'rib',
  'drains',
  'joints',
  'ends',
] as const;
export type SteelTap = (typeof STEEL_TAPS)[number];

/** What a tap is snapped to before it is kept: what stands at the roof's edge snaps there. */
type TapSnap = 'corners' | 'edges' | 'none';
const SNAPS: Readonly<Record<SteelTap | 'start', TapSnap>> = {
  // A line inside the roof (a purlin, a beam, a rib, a lap) stands where the finger put it.
  screws: 'none',
  beams: 'none',
  ribs: 'none',
  lap: 'none',
  rib: 'none',
  // A drain sits at the parapet, a slab joint and the house's end run from edge to edge.
  drains: 'edges',
  joints: 'edges',
  ends: 'edges',
  // The tape starts at a corner where one is near.
  start: 'corners',
};
/** A corner this near takes a tap that snaps to corners; an edge this near, one that snaps to edges. */
const CORNER_REACH_M = 0.5;
const EDGE_REACH_M = 0.3;

/** Taps a kind keeps as one: a slab joint or a house's end is a line of two. */
const TAPS_EACH: Readonly<Record<SteelTap, 1 | 2>> = {
  screws: 1,
  beams: 1,
  ribs: 1,
  lap: 1,
  rib: 1,
  drains: 1,
  joints: 2,
  ends: 2,
};

/** Kinds read from two taps: a beam and the one beside it, a rib and its neighbour, a line's ends. */
const PAIRED: ReadonlySet<SteelTap> = new Set(['beams', 'ribs', 'joints', 'ends']);

/** The first tap of a line waits for its second: it is shown, and nothing is kept yet. */
export const steelTapWaits = (tap: SteelTap, taps: number): boolean =>
  TAPS_EACH[tap] === 2 && taps % 2 === 1;

/** The next tap pairs with the last: it gives the spacing, or ends the line. */
export const steelTapSecond = (tap: SteelTap, taps: number): boolean =>
  PAIRED.has(tap) && taps % 2 === 1;

const far = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.east - b.east, a.north - b.north);

/**
 * A tap on a roof whose outline is `corners`, snapped as its kind asks: to a corner within reach, else
 * to the nearest edge within reach; else where it fell.
 */
export function steelTapSnapped(
  tap: SteelTap | 'start',
  corners: readonly GroundPoint[],
  at: GroundPoint,
): GroundPoint {
  const snap = SNAPS[tap];
  if (snap === 'none' || corners.length < 2) return at;
  if (snap === 'corners') {
    const corner = corners.find((one) => far(one, at) <= CORNER_REACH_M);
    if (corner !== undefined) return corner;
  }
  const edge = outlineNearest(corners, at);
  return far(edge, at) <= EDGE_REACH_M ? edge : at;
}

/** The point of a roof's outline nearest a point: on the edge nearest it. */
export function outlineNearest(corners: readonly GroundPoint[], at: GroundPoint): GroundPoint {
  let best = corners[0] ?? at;
  let bestM = Number.POSITIVE_INFINITY;
  corners.forEach((from, i) => {
    const on = nearestOnSegment(at, from, corners[(i + 1) % corners.length] as GroundPoint);
    const off = far(on, at);
    if (off < bestM) [best, bestM] = [on, off];
  });
  return best;
}
