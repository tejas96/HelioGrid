import { MM_PER_M } from '../format/measurement';
import type { SteelBolt } from './steel';
import type { SteelPlateMm } from './steel-maker';

/**
 * Where a leg meets its rafter (`T-M05-005`): through one flat cleat plate. Two bolts in line along
 * the leg cannot stand in a C 70 rafter's web with one and a half holes to each flange, nor two along
 * the rafter across a 40 mm leg, so the leg's top stands under the rafter and the plate holds both:
 * the leg's bolts in line along the leg, each through a slot in the leg (the height is set on site)
 * and a round hole in the plate; the rafter's in line along the rafter, on its web's middle line,
 * through round holes in the plate and the web. Holes stand two and a half bolts apart and one and a
 * half holes from any edge (IS 800:2007, 10.2); the leg's top stands under the rafter by its slot's
 * travel, so the leg can rise as far as it can drop. The plate's sides follow from its holes, rounded
 * up to 5 mm; its thickness is the frame's plate class. Ours, confirm.
 */

/** Holes stand this many bolts apart, and this many holes from an edge or a cut end (IS 800). */
const BOLTS_PITCH = 2.5;
export const HOLE_END_HOLES = 1.5;
/** A plate's sides are cut to whole steps of this, mm. */
const PLATE_STEP_MM = 5;

/** A hole is a bolt's width and its clearance: 1 mm up to M14, 2 mm to M24, then 3 mm (IS 800:2007, Table 19). */
export const holeMmOf = (bolt: Pick<SteelBolt, 'd'>): number =>
  bolt.d + (bolt.d <= 14 ? 1 : bolt.d <= 24 ? 2 : 3);

/** A hole in the cleat plate: from its top edge, and across from its middle line, mm. */
export interface CleatHole {
  readonly atMm: number;
  readonly acrossMm: number;
  readonly mm: number;
}

/** A leg's cleat as the maker places it. Each place is in metres in the plate's own plane. */
export interface LegCleat {
  /** How far the leg's top stands under the rafter's middle line, over the leg's middle. */
  readonly topDrop: number;
  /** The leg's bolts, under the rafter's middle line, the top one first. */
  readonly legDrops: readonly number[];
  /** The rafter's bolts, along the rafter from the leg's middle; up the tilt is more. */
  readonly rafterAlong: readonly number[];
  /** The plate's middle: along the ground way up the tilt, and under the rafter's middle line. */
  readonly middle: { readonly along: number; readonly drop: number };
  /** Width (along the rafter), length (along the leg) and thickness, mm. */
  readonly mm: SteelPlateMm;
  /** The plate's own holes: the rafter's first, then the leg's. */
  readonly holes: readonly CleatHole[];
}

const stepUp = (mm: number) => Math.ceil(mm / PLATE_STEP_MM - 1e-9) * PLATE_STEP_MM;

/**
 * The cleat of a leg's top. `bolt` is the joint's: `n` of them stand in the leg and `n` in the
 * rafter, each through a hole of its own width; `slot` the leg's slots, width × length, mm; `rafterMm`
 * the rafter's height and `legMm` the leg's width against the plate; `sinTilt` the rafter's rise a
 * metre along it; `thickMm` the frame's plate class.
 */
export function legCleatOf(
  bolt: Pick<SteelBolt, 'd' | 'n'>,
  slot: readonly [number, number],
  size: { readonly rafterMm: number; readonly legMm: number; readonly thickMm: number },
  sinTilt: number,
): LegCleat {
  const hole = holeMmOf(bolt);
  const edge = HOLE_END_HOLES * hole;
  const pitch = BOLTS_PITCH * bolt.d;
  const [wide, long] = slot;
  const travel = (long - wide) / 2;
  const n = Math.max(1, bolt.n);
  const cos = Math.sqrt(Math.max(0, 1 - sinTilt ** 2)) || 1;
  // The rafter's underside, over the leg's lower corner, and the slot's travel under it.
  const topDrop = size.rafterMm / 2 / cos + (size.legMm / 2) * Math.abs(sinTilt / cos) + travel;
  // The leg's cut end stands one and a half holes from the centre of its top slot's far end (IS 800).
  const first = Math.max(topDrop + travel + HOLE_END_HOLES * wide, pitch);
  const apart = long + pitch;
  const legDrops = Array.from({ length: n }, (_, i) => first + i * apart);
  const rafterAlong = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
  const rafterAt = rafterAlong.map((r) => ({ x: r * cos, y: -r * sinTilt }));
  // The plate stands even about its holes across; its length grows downward to its next 5 mm.
  const xs = [0, ...rafterAt.map(({ x }) => x)];
  const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
  const width = stepUp(Math.max(...xs) - Math.min(...xs) + 2 * edge);
  const top = Math.min(...rafterAt.map(({ y }) => y)) - edge;
  const length = stepUp((legDrops.at(-1) ?? first) + edge - top);
  const holes: CleatHole[] = [
    ...rafterAt.map(({ x, y }) => ({ atMm: y - top, acrossMm: x - middle, mm: hole })),
    ...legDrops.map((y) => ({ atMm: y - top, acrossMm: -middle, mm: hole })),
  ].map((one) => ({ ...one, atMm: Math.round(one.atMm), acrossMm: Math.round(one.acrossMm) }));
  const m = (mm: number) => mm / MM_PER_M;
  return {
    topDrop: m(topDrop),
    legDrops: legDrops.map(m),
    rafterAlong: rafterAlong.map(m),
    middle: { along: m(middle), drop: m(top + length / 2) },
    mm: [width, length, size.thickMm],
    holes,
  };
}
