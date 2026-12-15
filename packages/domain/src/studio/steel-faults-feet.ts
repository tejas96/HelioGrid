import type { GroundPoint } from './ground';
import { distanceToSegment, pointInside, segmentsCross } from './roof-shape';
import type { SteelFault } from './steel-faults-kinds';
import {
  barKindOf,
  barSizeKey,
  legEndCode,
  OVERHEAD_BARS,
  pointOf,
  type SteelClash,
  type SteelMade,
  type SteelRowMade,
  sizeB,
  spotKindOf,
  type V3,
} from './steel-maker';
import { footClearOf } from './steel-maker-hand';
import {
  floorAt,
  groundRing,
  type SteelKeepOff,
  type SteelRoofSite,
  type SteelRowAsk,
  type SteelSite,
} from './steel-maker-input';

/**
 * Where the checker finds a part on what it must not stand on or over (`T-M05-005`): its own reading
 * of the roofs, on the shared ring maths (`roof-shape.ts`), not the maker's — so a slip in the maker's
 * test shows here.
 */

const MM = 1_000;

const ground = ([east, north]: V3): GroundPoint => ({ east, north });

/** How far a point stands from a ring's sides (`closed`), or from a line through its points. */
function fromSides(ring: readonly GroundPoint[], p: GroundPoint, closed: boolean): number {
  let best = Number.POSITIVE_INFINITY;
  for (let i = closed ? 0 : 1; i < ring.length; i++) {
    const a = ring[i === 0 ? ring.length - 1 : i - 1] as GroundPoint;
    best = Math.min(best, distanceToSegment(p, a, ring[i] as GroundPoint));
  }
  return best;
}

/** Whether a point stands within `reach` of an area's box. */
const nearBox = ({ box }: SteelKeepOff, p: GroundPoint, reach: number) =>
  p.east >= box.west - reach &&
  p.east <= box.east + reach &&
  p.north >= box.south - reach &&
  p.north <= box.north + reach;

/** Whether a foot of half-width `half` at `p` meets what a person keeps it off. */
function meets(off: SteelKeepOff, p: GroundPoint, half: number): boolean {
  const reach = half + (off.apart ?? 0);
  if (!nearBox(off, p, reach)) return false;
  const ring = groundRing(off.ring);
  if (off.apart !== undefined) return fromSides(ring, p, false) < reach;
  return pointInside(p, ring) || fromSides(ring, p, true) < half;
}

/** What a foot of half-width `half` at `p` stands on that it must not: a thing, or past the roof's edge. */
function footClash(roof: SteelRoofSite, p: GroundPoint, half: number): SteelClash | null {
  for (const off of roof.keepOff) if (meets(off, p, half)) return off.why;
  const ring = groundRing(roof.ring);
  if (!pointInside(p, ring)) return 'edge';
  for (let i = 0; i < ring.length; i++) {
    const b = ring[(i + 1) % ring.length] as GroundPoint;
    const side = distanceToSegment(p, ring[i] as GroundPoint, b);
    if (side < half + (roof.sideIn[i] ?? 0)) return 'edge';
  }
  return null;
}

/** One table's feet as the checker reads them. */
interface Feet {
  readonly made: SteelMade;
  readonly row: SteelRowMade;
  readonly roof: SteelRoofSite;
  readonly clear: number;
  readonly out: SteelFault[];
}

function footFault(
  feet: Feet,
  p: V3,
  half: number,
  at: { readonly line: number; readonly end: number },
  part: 'plate' | 'mat' | 'base',
) {
  const why = footClash(feet.roof, ground(p), half);
  if (why !== null) feet.out.push({ kind: 'foot', row: feet.row.index, why, part, ...at });
}

/** The plates and the mats of a table, each by its foot's size. */
function plateFaults(feet: Feet) {
  const { spots } = feet.made;
  for (let i = feet.row.spots[0]; i < feet.row.spots[1]; i++) {
    const kind = spotKindOf(spots.kind[i] as number);
    const foot = feet.made.feet[spots.key[i] as number];
    if ((kind !== 'plate' && kind !== 'mat') || foot === undefined) continue;
    const plated = kind === 'plate' && (foot.kind === 'bolt' || foot.kind === 'roof');
    const side = plated ? foot.plateMm[0] : foot.sizeMm[0];
    const at = { line: spots.line[i] as number, end: spots.end[i] as number };
    footFault(feet, pointOf(spots.at, i), side / MM / 2 + feet.clear, at, kind);
  }
}

/** Both ends of each base rail of a weights frame, by the rail's width. */
function baseFaults(feet: Feet) {
  const { bars, sizes } = feet.made;
  for (let i = feet.row.bars[0]; i < feet.row.bars[1]; i++) {
    if (barKindOf(bars.kind[i] as number) !== 'base') continue;
    const size = sizes[barSizeKey(bars, i)];
    const half = (size === undefined ? 0 : sizeB(size) / 2) + feet.clear;
    const line = bars.line[i] as number;
    footFault(feet, pointOf(bars.from, i), half, { line, end: legEndCode('front') }, 'base');
    footFault(feet, pointOf(bars.to, i), half, { line, end: legEndCode('back') }, 'base');
  }
}

/** The feet of a table that stand where no foot may: plates, a weights frame's mats and base rail ends. */
export function feetFaults(
  made: SteelMade,
  site: SteelSite,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const roof = site.roofs[ask.roof];
  if (roof === undefined) return;
  const feet = { made, row, roof, clear: footClearOf(ask.frame), out };
  plateFaults(feet);
  baseFaults(feet);
}

/** Whether a bar seen from above passes over an area: by their boxes first, then by its shape. */
function barOver(opening: SteelKeepOff, a: V3, b: V3): boolean {
  const { box } = opening;
  if (
    Math.max(a[0], b[0]) < box.west ||
    Math.min(a[0], b[0]) > box.east ||
    Math.max(a[1], b[1]) < box.south ||
    Math.min(a[1], b[1]) > box.north
  )
    return false;
  const ring = groundRing(opening.ring);
  const [p, q] = [ground(a), ground(b)];
  if (pointInside(p, ring) || pointInside(q, ring)) return true;
  return ring.some((c, i) => segmentsCross(p, q, c, ring[(i + 1) % ring.length] as GroundPoint));
}

/** A bar over an opening; lower than its lid swung open, a second fault. */
function openingFault(
  opening: SteelKeepOff,
  at: { readonly row: number; readonly bar: number; readonly low: number },
  out: SteelFault[],
) {
  const { row, bar, low } = at;
  const thing = opening.id === undefined ? {} : { thing: opening.id };
  out.push({ kind: 'over_opening', row, bar, ...thing });
  const lid = (opening.heightM ?? 0) + (opening.lidM ?? 0);
  if (opening.lidM !== undefined && low < lid)
    out.push({ kind: 'lid', row, bar, m: low, ...thing });
}

/** The bars of a table over an opening, and those lower than a hatch's lid swung open. */
export function openingFaults(
  made: SteelMade,
  site: SteelSite,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const roof = site.roofs[ask.roof];
  const openings = (roof?.keepOff ?? []).filter((off) => off.why === 'opening');
  const deck = ask.sides[0]?.table.deck;
  if (openings.length === 0 || deck === undefined) return;
  const { bars } = made;
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (!OVERHEAD_BARS.has(bars.kind[i] as number)) continue;
    const [a, b] = [pointOf(bars.from, i), pointOf(bars.to, i)];
    const low = Math.min(a[2], b[2]) - floorAt(roof, deck, a[0], a[1]);
    for (const opening of openings)
      if (barOver(opening, a, b)) openingFault(opening, { row: row.index, bar: i, low }, out);
  }
}
