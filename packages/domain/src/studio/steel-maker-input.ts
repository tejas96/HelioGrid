import type { PanelSize } from './panel-rows';
import type { PanelRow } from './panels';
import { type Plane, upOn } from './roof-cuts';
import type { SteelFrame, SteelHand } from './steel';
import type { SteelClash, SteelTable, V3 } from './steel-maker';

/**
 * What the steel maker reads (`T-M05-005`, §7): each roof as the feet meet it — its outline and walls,
 * what stands on it, its floor — and each table of panels in its own ways. `steel-maker-site.ts`
 * builds them from a design; the maker reads nothing else.
 */

/** A point seen from above: east and north. */
export type P2 = readonly [number, number];

/** What a foot keeps off, seen from above. */
export interface SteelKeepOff {
  readonly why: SteelClash;
  /** An area's corners; with `apart`, a line through its points that a foot keeps `apart` from. */
  readonly ring: readonly P2[];
  readonly apart?: number;
  /** A box round it, for the quick test: west, south, east, north. */
  readonly box: readonly [number, number, number, number];
  /** The thing it is, by id. */
  readonly id?: string;
  /** A thing's height, and how high its lid stands when it swings open (a hatch): for the checker. */
  readonly heightM?: number;
  readonly lidM?: number;
}

/** A floor that falls: metres down for each metre, and to where. */
export interface SteelFall {
  readonly per: number;
  /** The way it falls, when no drain is marked; `null` with drains. */
  readonly down: P2 | null;
  readonly drains: readonly P2[];
  /** Where the floor stands highest, in the measure of `fallOf`: it drops from there. */
  readonly top: number;
}

/** One roof, as the feet meet it. */
export interface SteelRoofSite {
  readonly ring: readonly P2[];
  /** For each side, how far its wall's inner face stands in from the outline (0: an open edge). */
  readonly sideIn: readonly number[];
  readonly keepOff: readonly SteelKeepOff[];
  /** Column stubs: offered as a foot with a cap when one stands near (§7.1 rule 10). */
  readonly stubs: readonly { readonly id: string; readonly ring: readonly P2[] }[];
  readonly fall: SteelFall | null;
  /** The beams below a slab, as a person marked them; `null`: not known. */
  readonly beams: { readonly every: number; readonly from: P2; readonly deg: number } | null;
  /** A stone slab: every leg line stands on a beam. */
  readonly onBeams: boolean;
  /** Tape corners a person chose: where the tape starts, and a point it runs toward. */
  readonly starts: readonly { readonly at: P2; readonly toward: P2 }[];
}

export interface SteelSite {
  readonly roofs: readonly SteelRoofSite[];
  /** The longest piece a person can carry up: no bar is longer. */
  readonly carryM?: number;
}

/** One band of a table: a row's panels, where they stand in the table's own ways. */
export interface SteelBand {
  /** Its first panel edge along the table, and its low edge up it. */
  readonly x: number;
  readonly s: number;
  readonly size: PanelSize;
  readonly gapM: number;
  readonly across: number;
  readonly tiers: number;
  /** The places that hold a panel: tier × across + place. */
  readonly filled: ReadonlySet<number>;
  readonly panelKg: number | null;
  /** The panel's mounting holes apart, along its long side; `null`: not known. */
  readonly holeSpacingM: number | null;
}

/** One side of a table: its ways and its bands, the lead row's first. */
export interface SteelSideAsk {
  readonly table: SteelTable;
  readonly bands: readonly SteelBand[];
}

/** One table as the maker reads it: a row, or two rows saved as one table of two ways. */
export interface SteelRowAsk {
  /** The panel rows, by id, the one that leads first. */
  readonly rows: readonly string[];
  /** Its place in the answer's rows. */
  readonly index: number;
  readonly roof: number;
  readonly hold: PanelRow['hold'];
  readonly form: PanelRow['form'];
  /** The low edge's height over the surface. */
  readonly lowM: number;
  /** A tent has two, back to back; side 1 stands on side 0's top legs. */
  readonly sides: readonly SteelSideAsk[];
  readonly frame: SteelFrame;
  readonly hand: SteelHand | null;
}

/** Whether a point lies inside a ring. */
export function inRing(ring: readonly P2[], e: number, n: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as P2;
    const [xj, yj] = ring[j] as P2;
    if (yi > n !== yj > n && e < ((xj - xi) * (n - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** How far a point stands from the segment `a`–`b`. */
export function toSegment(a: P2, b: P2, e: number, n: number): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((e - a[0]) * dx + (n - a[1]) * dy) / (dx * dx + dy * dy || 1)),
  );
  return Math.hypot(e - a[0] - t * dx, n - a[1] - t * dy);
}

/** How far a point stands from a ring's sides (`closed`) or from a line through its points. */
export function toRing(ring: readonly P2[], e: number, n: number, closed = true): number {
  let best = Number.POSITIVE_INFINITY;
  const first = closed ? 0 : 1;
  for (let i = first; i < ring.length; i++) {
    const a = ring[i === 0 ? ring.length - 1 : i - 1] as P2;
    best = Math.min(best, toSegment(a, ring[i] as P2, e, n));
  }
  return best;
}

/** A box round some points, grown by `by`: west, south, east, north. */
export function boxOf(points: readonly P2[], by = 0): [number, number, number, number] {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points)
    [w, s, e, n] = [Math.min(w, x), Math.min(s, y), Math.max(e, x), Math.max(n, y)];
  return [w - by, s - by, e + by, n + by];
}

function keptOff(off: SteelKeepOff, e: number, n: number, half: number): boolean {
  const reach = half + (off.apart ?? 0);
  const [w, s, east, north] = off.box;
  if (e < w - reach || e > east + reach || n < s - reach || n > north + reach) return false;
  if (off.apart !== undefined) return toRing(off.ring, e, n, false) < reach;
  return inRing(off.ring, e, n) || toRing(off.ring, e, n) < half;
}

/** Past the roof's edge, or nearer its wall than a foot's half. */
function pastEdge(roof: SteelRoofSite, e: number, n: number, half: number): boolean {
  if (!inRing(roof.ring, e, n)) return true;
  const { ring } = roof;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i] as P2;
    const b = ring[(i + 1) % ring.length] as P2;
    if (toSegment(a, b, e, n) < half + (roof.sideIn[i] ?? 0)) return true;
  }
  return false;
}

/**
 * Why a foot of half-width `half` (its own half and the clear gap) cannot stand at a point of a
 * roof: the first thing it meets; `null` where it may.
 */
export function clashAt(roof: SteelRoofSite, at: V3, half: number): SteelClash | null {
  const [e, n] = at;
  for (const off of roof.keepOff) if (keptOff(off, e, n, half)) return off.why;
  return pastEdge(roof, e, n, half) ? 'edge' : null;
}

/** How far a point stands along the fall's measure: from a drain, or along the way it falls. */
export function fallOf(fall: Pick<SteelFall, 'down' | 'drains'>, e: number, n: number): number {
  if (fall.down !== null) return -(e * fall.down[0] + n * fall.down[1]);
  let near = Number.POSITIVE_INFINITY;
  for (const [x, y] of fall.drains) near = Math.min(near, Math.hypot(e - x, n - y));
  return Number.isFinite(near) ? near : 0;
}

/** The floor's height under a point: the surface, less how far the floor fell to get there. */
export function floorAt(roof: SteelRoofSite | undefined, deck: Plane, e: number, n: number) {
  const top = upOn(deck, { east: e, north: n });
  const fall = roof?.fall;
  return fall ? top - (fall.top - fallOf(fall, e, n)) * fall.per : top;
}
