import type { SteelFrame } from './steel';
import {
  barKindOf,
  OVERHEAD_BARS,
  pointOf,
  type SteelClash,
  type SteelMade,
  type SteelRowMade,
  spotKindOf,
  type V3,
} from './steel-maker';
import {
  clashAt,
  floorAt,
  inRing,
  type P2,
  type SteelKeepOff,
  type SteelRowAsk,
  type SteelSite,
} from './steel-maker-input';
import { FOOT_CLEAR_M } from './steel-maker-run';

/**
 * The steel's checker (`T-M05-005`, §7.5), written apart from the maker: it reads the parts as made
 * and the roofs as they stand, and marks what a person must look at. It never marks strength: no
 * word of it says a frame holds.
 */

export type SteelFaultKind =
  /** A foot on a thing, past an edge, on a joint or a drain, or in a way kept free: `why` says which. */
  | 'foot'
  /** A bar over a hatch, a skylight or a vent. */
  | 'over_opening'
  /** A bar lower than a hatch's lid when it swings up. */
  | 'lid'
  /** A span past the rule book's line. */
  | 'span'
  /** The panels' low edge under the market's least. */
  | 'low_edge'
  /** Less free height under a walk-under frame than the market asks, knees counted. */
  | 'head_room'
  /** A leg shorter than a block can take, or longer than a bar: a leg is never joined. */
  | 'leg_short'
  | 'leg_long'
  /** A hold the roof does not allow. */
  | 'hold'
  /** Walkways (§7.6): under the glass, short of head room, a span past its limit, an edge with no rail, over a fragile sheet. `steel-walks.ts` finds them and they join this list. */
  | 'walk_under_glass'
  | 'walk_head_room'
  | 'walk_span'
  | 'walk_no_rail'
  | 'walk_fragile';

export interface SteelFault {
  readonly kind: SteelFaultKind;
  /** The table, by its place in the answer. */
  readonly row: number;
  /** The part it is on, by its place in `made.bars`, where it is one. */
  readonly bar?: number;
  /** A foot's line and end code, as its parts carry them. */
  readonly line?: number;
  readonly end?: number;
  readonly why?: SteelClash;
  /** The measure the fault is about, m: the span, the height, the leg. */
  readonly m?: number;
  /** The thing it is about, by id. */
  readonly thing?: string;
}

export interface SteelCheckInput {
  readonly made: SteelMade;
  readonly site: SteelSite;
  readonly asks: readonly SteelRowAsk[];
  /** A move off a thing may make a span this much longer than the frame's own (§7.1 rule 4). */
  readonly spanSlackM: number;
  /** The free height the market asks under a walk-under frame (India 2.44 m); `null`: none. */
  readonly walkUnderFreeM: number | null;
  /** The holds a roof allows, by its place in the design. */
  readonly holdsOf: (roof: number) => readonly string[];
  /** Walkway faults, as `steel-walks.ts` finds them. */
  readonly walks?: readonly SteelFault[];
}

const MM = 1_000;
/** The shortest leg a block can take (§14 row 54). */
const LEG_LEAST_M = 0.15;

/** Whether two segments seen from above cross. */
function crosses(a: P2, b: P2, c: P2, d: P2): boolean {
  const side = (p: P2, q: P2, r: P2) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Whether a bar seen from above passes over an area. */
function over(ring: readonly P2[], a: P2, b: P2): boolean {
  if (inRing(ring, a[0], a[1]) || inRing(ring, b[0], b[1])) return true;
  return ring.some((p, i) => crosses(a, b, p, ring[(i + 1) % ring.length] as P2));
}

/** The feet of a table that stand where no foot may. */
function feetFaults(
  input: SteelCheckInput,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const roof = input.site.roofs[ask.roof];
  const { spots } = input.made;
  if (roof === undefined) return;
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    if (spotKindOf(spots.kind[i] as number) !== 'plate') continue;
    const foot = input.made.feet[spots.key[i] as number];
    if (foot === undefined) continue;
    const side = foot.kind === 'bolt' || foot.kind === 'roof' ? foot.plateMm[0] : foot.sizeMm[0];
    const why = clashAt(roof, pointOf(spots.at, i), side / MM / 2 + FOOT_CLEAR_M);
    const at = { line: spots.line[i] as number, end: spots.end[i] as number };
    if (why !== null) out.push({ kind: 'foot', row: row.index, why, ...at });
  }
}

/** Whether a bar seen from above stands over an opening: by their boxes first, then by its shape. */
function barOver(opening: SteelKeepOff, a: V3, b: V3): boolean {
  const [w, south, e, n] = opening.box;
  const apart =
    Math.max(a[0], b[0]) < w ||
    Math.min(a[0], b[0]) > e ||
    Math.max(a[1], b[1]) < south ||
    Math.min(a[1], b[1]) > n;
  return !apart && over(opening.ring, [a[0], a[1]], [b[0], b[1]]);
}

/** A bar over an opening; lower than its lid swung open, a second fault. */
function openingFault(
  opening: SteelKeepOff,
  low: number,
  row: number,
  bar: number,
  out: SteelFault[],
) {
  const thing = opening.id === undefined ? {} : { thing: opening.id };
  out.push({ kind: 'over_opening', row, bar, ...thing });
  const lid = (opening.heightM ?? 0) + (opening.lidM ?? 0);
  if (opening.lidM !== undefined && low < lid)
    out.push({ kind: 'lid', row, bar, m: low, ...thing });
}

/** The bars of a table over an opening, and those lower than a hatch's lid swung open. */
function openingFaults(
  input: SteelCheckInput,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const roof = input.site.roofs[ask.roof];
  const openings = (roof?.keepOff ?? []).filter((off: SteelKeepOff) => off.why === 'opening');
  const deck = ask.sides[0]?.table.deck;
  if (openings.length === 0 || deck === undefined) return;
  const { bars } = input.made;
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (!OVERHEAD_BARS.has(bars.kind[i] as number)) continue;
    const [a, b] = [pointOf(bars.from, i), pointOf(bars.to, i)];
    const low = Math.min(a[2], b[2]) - floorAt(roof, deck, a[0], a[1]);
    for (const opening of openings)
      if (barOver(opening, a, b)) openingFault(opening, low, row.index, i, out);
  }
}

/** The legs of a table shorter than a block can take, or longer than a bar. */
function legFaults(
  input: SteelCheckInput,
  row: SteelRowMade,
  frame: SteelFrame,
  out: SteelFault[],
) {
  const { bars } = input.made;
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (barKindOf(bars.kind[i] as number) !== 'leg') continue;
    const long = bars.long[i] as number;
    // A weights frame's posts are short by design: the least is a leg's on a block or a plate.
    if (long < LEG_LEAST_M && frame.ready !== 'weights')
      out.push({ kind: 'leg_short', row: row.index, bar: i, m: long });
    if (long > frame.barM.metres) out.push({ kind: 'leg_long', row: row.index, bar: i, m: long });
  }
}

/** A table's own facts: its spans, its low edge, its free height, its hold. */
function tableFaults(
  input: SteelCheckInput,
  row: SteelRowMade,
  ask: SteelRowAsk,
  out: SteelFault[],
) {
  const { frame } = ask;
  const most =
    frame.limits.spanM ?? (ask.hand?.spanM?.metres ?? frame.spanM.metres) + input.spanSlackM;
  for (const span of row.spans)
    if (span > most + 1e-6) out.push({ kind: 'span', row: row.index, m: span });
  if (ask.hold !== 'flat_on' && ask.lowM < frame.rules.lowEdgeM - 1e-6) {
    out.push({ kind: 'low_edge', row: row.index, m: ask.lowM });
  }
  const free = input.walkUnderFreeM;
  if (
    ask.hold === 'walk_under' &&
    free !== null &&
    row.lowestM !== null &&
    row.lowestM < free - 1e-6
  ) {
    out.push({ kind: 'head_room', row: row.index, m: row.lowestM });
  }
  if (!input.holdsOf(ask.roof).includes(ask.hold)) out.push({ kind: 'hold', row: row.index });
  legFaults(input, row, frame, out);
}

/** Every fault of the steel, table by table, then the walkways'. */
export function steelFaultsOf(input: SteelCheckInput): SteelFault[] {
  const out: SteelFault[] = [];
  input.made.rows.forEach((row, k) => {
    const ask = input.asks[k];
    if (ask === undefined) return;
    feetFaults(input, row, ask, out);
    openingFaults(input, row, ask, out);
    tableFaults(input, row, ask, out);
  });
  return [...out, ...(input.walks ?? [])];
}
