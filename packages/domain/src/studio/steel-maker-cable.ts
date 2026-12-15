import { placeOn, type SteelNote, type SteelPieces, UP, type V3 } from './steel-maker';
import { cross2, type Laid, linesLaid, plan } from './steel-maker-cable-lines';
import type { TableMade } from './steel-maker-frame';
import {
  floorAt,
  type P2,
  type SteelRoofSite,
  type SteelRowAsk,
  type SteelSite,
  toSegment,
} from './steel-maker-input';
import { kitCountsOf, kitUnitsOf } from './steel-maker-kits';
import type { SteelRoofNote } from './steel-maker-roof-say';

/**
 * A cable frame: a maker's system, laid out from its typed table (`T-M05-005`). Each row's lines run
 * along it to the roof's edge, an anchor at each end. The anchors are as many as the table's anchor
 * part counts on the roof: the line ends first, the rest spread evenly round the roof's edge, each
 * carried by the row nearest it. A table with fewer anchors than line ends makes the frame wait. The
 * app never sizes a cable or an anchor, and never draws a part the table lacks.
 */

/** One line of a row: how far up its table, and where it meets the roof's edge, along the row. */
interface CableLine {
  readonly s: number;
  readonly x0: number;
  readonly x1: number;
}

/** What the roof's plan gives one row of a cable frame. */
export interface CableRow {
  readonly lines: readonly CableLine[];
  /** The anchors past the line ends this row carries, spread round the roof's edge. */
  readonly extras: readonly V3[];
  readonly notes: readonly SteelRoofNote[];
}

const MM = 1_000;
/** An anchor stands this far in from the roof's edge. */
const ANCHOR_IN_M = 0.1;

/** Where a line along the row meets the roof's edge before and after the row: places along the row. */
function toEdges(ring: readonly P2[], from: P2, way: P2, x0: number, x1: number): [number, number] {
  let [lo, hi] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] as P2;
    const e: P2 = [q[0] - p[0], q[1] - p[1]];
    const den = cross2(way, e);
    if (Math.abs(den) < 1e-12) return;
    const d: P2 = [p[0] - from[0], p[1] - from[1]];
    const [t, u] = [cross2(d, e) / den, cross2(d, way) / den];
    if (u < 0 || u > 1) return;
    if (t <= x0) lo = Math.max(lo, t);
    if (t >= x1) hi = Math.min(hi, t);
  });
  const step = ANCHOR_IN_M / Math.hypot(way[0], way[1]);
  return [Number.isFinite(lo) ? lo + step : x0, Number.isFinite(hi) ? hi - step : x1];
}

/** Points evenly round a ring, `n` of them. */
function roundRing(ring: readonly P2[], n: number): P2[] {
  const sides = ring.map((a, i) => [a, ring[(i + 1) % ring.length] as P2] as const);
  const long = ([a, b]: readonly [P2, P2]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const total = sides.reduce((sum, side) => sum + long(side), 0);
  return Array.from({ length: n }, (_, k): P2 => {
    let at = ((k + 0.5) * total) / n;
    for (const side of sides) {
      const [a, b] = side;
      if (at <= long(side))
        return [a[0] + ((b[0] - a[0]) * at) / long(side), a[1] + ((b[1] - a[1]) * at) / long(side)];
      at -= long(side);
    }
    return ring[0] ?? [0, 0];
  });
}

/** The row an anchor round the edge belongs to: the nearest one. */
function nearestAsk(asks: readonly SteelRowAsk[], p: P2): SteelRowAsk | undefined {
  let best: { ask: SteelRowAsk; far: number } | undefined;
  for (const ask of asks) {
    const table = ask.sides[0]?.table;
    if (table === undefined) continue;
    const c = placeOn(table, 0, 0, 0);
    const far = Math.hypot(c[0] - p[0], c[1] - p[1]);
    if (best === undefined || far < best.far) best = { ask, far };
  }
  return best?.ask;
}

/** The hatches, skylights and drains a line from `a` to `b` would cross: the row splits there. */
function crossings(roof: SteelRoofSite, a: P2, b: P2): string[] {
  return roof.keepOff
    .filter((off) => off.why === 'opening' || off.why === 'drain')
    .filter((off) => off.ring.some((p) => toSegment(a, b, p[0], p[1]) <= (off.apart ?? 0) + 1e-6))
    .map((off) => off.id ?? off.why);
}

/** One holding row's lines run to the roof's edge; a line over an opening is said once. */
function oneLines(roof: SteelRoofSite, one: Laid, notes: SteelRoofNote[]): CableLine[] {
  const table = one.ask.sides[0]?.table;
  if (table === undefined) return [];
  const way: P2 = [table.a[0], table.a[1]];
  const wide = one.band.across * (one.band.size.alongM + one.band.gapM) - one.band.gapM;
  return one.lines.map(({ s }) => {
    const from = plan(placeOn(table, 0, s, 0));
    const [x0, x1] = toEdges(roof.ring, from, way, one.band.x, one.band.x + wide);
    const at = (x: number): P2 => [from[0] + way[0] * x, from[1] + way[1] * x];
    for (const thing of crossings(roof, at(x0), at(x1)))
      if (!notes.some((note) => note.kind === 'cable_crosses' && note.thing === thing))
        notes.push({ kind: 'cable_crosses', thing });
    return { s, x0, x1 };
  });
}

/** One row's lines, and what it says: the next frame where it cannot hold, a line over an opening. */
function rowLines(roof: SteelRoofSite, own: readonly Laid[], notes: SteelRoofNote[]): CableLine[] {
  return own.flatMap((one) => {
    if (one.cannot === null) return oneLines(roof, one, notes);
    notes.push({ kind: 'cable_cannot', why: one.cannot });
    return [];
  });
}

/** The plan of one roof's cable frame: each row's lines, its share of the anchors and what it says. */
export function cableRowsOf(site: SteelSite, asks: readonly SteelRowAsk[]): Map<number, CableRow> {
  const out = new Map<number, CableRow>();
  const first = asks[0];
  const roof = first === undefined ? undefined : site.roofs[first.roof];
  const cable = first?.frame.cable;
  if (first === undefined || roof === undefined || cable === undefined) return out;
  const laid = linesLaid(asks, cable.anchorGapMm.value / MM);
  const ends = 2 * laid.reduce((sum, one) => sum + (one.cannot === null ? one.lines.length : 0), 0);
  const { anchors } = kitCountsOf(cable.parts, kitUnitsOf(asks, site, first.roof));
  const spread = roundRing(roof.ring, Math.max(0, (anchors ?? 0) - ends));
  const short: SteelRoofNote[] =
    anchors === null || anchors < ends
      ? [{ kind: 'cable_anchors', anchors: anchors ?? 0, ends }]
      : [];
  for (const ask of asks) {
    const notes = [...short];
    const lines = rowLines(
      roof,
      laid.filter((one) => one.ask === ask),
      notes,
    );
    const deck = ask.sides[0]?.table.deck;
    const extras = spread
      .filter((p) => deck !== undefined && nearestAsk(asks, p) === ask)
      .map((p): V3 => [p[0], p[1], deck === undefined ? 0 : floorAt(roof, deck, p[0], p[1])]);
    out.set(ask.index, { lines, extras, notes });
  }
  return out;
}

/** The slope of the roof under a row, in degrees. */
function slopeOf(ask: SteelRowAsk): number {
  const deck = ask.sides[0]?.table.deck;
  return deck === undefined ? 0 : (Math.atan(Math.hypot(deck.b, deck.c)) * 180) / Math.PI;
}

/** Whether a cable frame stops short on this roof; what it waits on and says goes into `notes`. */
function cableWaits(ask: SteelRowAsk, roof: SteelRoofSite, notes: SteelNote[]): boolean {
  const cable = ask.frame.cable;
  if (cable === undefined) {
    notes.push({ kind: 'asks', fact: 'maker' });
    return true;
  }
  const pull = roof.floors.find((floor) => floor.cableAnchor !== undefined)?.cableAnchor;
  const off =
    slopeOf(ask) > cable.mostDeg.value + 1e-9 ? 'too_steep' : pull === 'brick' ? 'brick' : null;
  if (off !== null) {
    notes.push({ kind: 'no_frame', why: off, material: roof.material });
    return true;
  }
  if (pull === undefined) notes.push({ kind: 'asks', fact: 'cable_anchor' });
  if (pull === 'unknown') notes.push({ kind: 'pull_unknown' });
  if (ask.sides[0]?.bands.some((band) => band.clamp === null))
    notes.push({ kind: 'asks', fact: 'clamp_range' });
  return false;
}

/** A cable frame's lines and anchors for one row, from its roof's plan. */
export function cableSteel(
  pieces: SteelPieces,
  ask: SteelRowAsk,
  roof: SteelRoofSite,
  rows: ReadonlyMap<number, CableRow>,
): TableMade {
  const notes: SteelNote[] = [];
  const out: TableMade = { lines: [], ids: [], spans: [], legs: 0, notes };
  const own = rows.get(ask.index);
  const table = ask.sides[0]?.table;
  if (cableWaits(ask, roof, notes) || own === undefined || table === undefined) return out;
  notes.push(...own.notes);
  const floor = (x: number, s: number): V3 => {
    const p = placeOn(table, x, s, 0);
    return [p[0], p[1], floorAt(roof, table.deck, p[0], p[1])];
  };
  for (const line of own.lines) {
    const ends = [floor(line.x0, line.s), floor(line.x1, line.s)] as const;
    pieces.bar('cable', null, ends[0], ends[1], UP);
    for (const at of ends) pieces.spot('line_anchor', at, UP, table.a);
  }
  for (const at of own.extras) pieces.spot('line_anchor', at, UP, UP);
  return out;
}
