import {
  type GroundPoint,
  type LegEnd,
  LINE_GAP_LEAST_M,
  type SteelPick,
  type SteelRowLines,
} from '@heliogrid/domain';
import {
  barCodeOf,
  dot3,
  flat3,
  legEndCode,
  legEndOf,
  length3,
  minus3,
  plus3,
  pointOf,
  type SteelMade,
  type SteelRowMade,
  times3,
  unit3,
  type V3,
} from '@heliogrid/domain/studio-kernel';
import { frontOf, legsOf, type MarkedLeg } from './steel-legs-of';
import type { SteelLegPull } from './steel-legs-view';
import { steelPartAt } from './steel-pick';

/**
 * Where the lines of a table stand on the ground (`T-M05-005`, `M07`, `M16`, `M25`): the way along its
 * row and up its tilt, read off the legs the maker made, so a finger's place on the floor gives a place
 * along the row, and a picked leg how far it may go.
 */

const LEG = barCodeOf('leg');
const RAFTER = barCodeOf('rafter');
/** The bars that run along a table and carry no line of their own. */
const ALONG = new Set([barCodeOf('purlin'), barCodeOf('long')]);
const FRONT = legEndCode('front');
const BACK = legEndCode('back');
/** Two bars of one run overlap or stand this near; farther apart, a hole parts two runs. */
const RUN_GAP_M = 0.05;
/** A line keeps this far inside its run's bars, and a foot this far inside its rafter. */
const KEEP_IN_M = 0.08;
/** With no rafter to read, a foot slides at most this far either way. */
const SLIDE_FREE_M = 0.3;

/** A table on the ground: its lines, the way along and up its tilt, its runs. */
export interface TableAxis {
  readonly table: number;
  readonly laid: SteelRowLines;
  /** The point of line place 0 on the floor of its front legs. */
  readonly origin: V3;
  /** Along the row, level; up its tilt; and how far a metre up the tilt goes over the floor. */
  readonly along: V3;
  readonly up: V3;
  readonly flat: number;
  /** How deep the table stands across, front to back, over the floor. */
  readonly deep: number;
  /** Each run's two ends along the row, as its bars reach. */
  readonly runs: readonly (readonly [number, number])[];
  readonly legs: readonly MarkedLeg[];
}

/** A point's place along the row. */
export const alongOf = (axis: TableAxis, at: V3): number =>
  dot3(minus3(at, axis.origin), axis.along);

/** The bars of a table that run along it, as runs: one for each stretch with no hole. */
function runsOf(made: SteelMade, row: SteelRowMade, place: (at: V3) => number) {
  const spans: [number, number][] = [];
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (!ALONG.has(made.bars.kind[i] as number)) continue;
    const [a, b] = [place(pointOf(made.bars.from, i)), place(pointOf(made.bars.to, i))];
    spans.push([Math.min(a, b), Math.max(a, b)]);
  }
  spans.sort((p, q) => p[0] - q[0]);
  const runs: [number, number][] = [];
  for (const [from, to] of spans) {
    const last = runs.at(-1);
    if (last !== undefined && from <= last[1] + RUN_GAP_M) last[1] = Math.max(last[1], to);
    else runs.push([from, to]);
  }
  return runs;
}

/** The way up a line's tilt: from its front leg's top to its back leg's; else along its rafter. */
function upOf(made: SteelMade, row: SteelRowMade, legs: readonly MarkedLeg[], along: V3): V3 {
  for (const front of legs) {
    if (front.end !== FRONT) continue;
    const back = legs.find((leg) => leg.line === front.line && leg.end === BACK);
    if (back !== undefined) return unit3(minus3(back.top, front.top));
  }
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (made.bars.kind[i] === RAFTER)
      return unit3(minus3(pointOf(made.bars.to, i), pointOf(made.bars.from, i)));
  }
  return flat3([-along[1], along[0], 0]);
}

/** A table's lines and the way they stand on the ground; `null` for a table with no legs on lines. */
export function tableAxisOf(made: SteelMade, table: number): TableAxis | null {
  const row = made.rows[table];
  const lead = row?.rows[0];
  if (row === undefined || lead === undefined || row.lines.length === 0) return null;
  const legs = legsOf(made, row);
  const front = frontOf(legs);
  const first = front[0];
  const last = front.at(-1);
  if (first === undefined || last === undefined) return null;
  const firstAt = row.lines[first.line] ?? 0;
  const lastAt = row.lines[last.line] ?? firstAt;
  const run = flat3(minus3(last.base, first.base));
  // A table of one line has no way along of its own to read: east stands in.
  const along: V3 = lastAt - firstAt > 1e-3 && length3(run) > 0 ? run : [1, 0, 0];
  const up = upOf(made, row, legs, along);
  const origin = minus3(first.base, times3(along, firstAt));
  const across = flat3(up);
  const deep = Math.max(0, ...legs.map((leg) => dot3(minus3(leg.base, origin), across)));
  const axis = {
    table,
    laid: { row: lead, lines: row.lines, ids: row.ids },
    origin,
    along,
    up,
    flat: length3([up[0], up[1], 0]) || 1,
    deep,
    runs: [] as (readonly [number, number])[],
    legs,
  };
  const runs = runsOf(made, row, (at) => alongOf(axis, at));
  const ends = [row.lines[0] ?? 0, row.lines.at(-1) ?? 0] as const;
  return { ...axis, runs: runs.length > 0 ? runs : [[ends[0] - KEEP_IN_M, ends[1] + KEEP_IN_M]] };
}

/** The run a place along the row stands in, by its two ends; `null` in a hole or past the row. */
export const runAt = (axis: TableAxis, at: number) =>
  axis.runs.find(([from, to]) => at >= from - 1e-6 && at <= to + 1e-6) ?? null;

/** The lines of a run, by their place along the row. */
export const linesIn = (axis: TableAxis, run: readonly [number, number]): number[] =>
  axis.laid.lines.filter((at) => at >= run[0] - 1e-6 && at <= run[1] + 1e-6);

/** The leg a pick names; `null` for any other part, or a leg the steel holds no more. */
export function pickedLeg(made: SteelMade, pick: SteelPick) {
  if (pick.part !== 'bar' || pick.kind !== LEG || pick.line === null || pick.end === null)
    return null;
  const bar = steelPartAt(made, pick);
  return bar === null ? null : { bar, line: pick.line, end: pick.end, mid: pick.mid };
}

/** How far a foot may slide along its rafter: inside it, and short of the line's other feet. */
function slideRange(made: SteelMade, axis: TableAxis, line: number, top: V3, end: LegEnd) {
  const row = made.rows[axis.table];
  let rafter: { from: V3; to: V3 } | null = null;
  for (let i = row?.bars[0] ?? 0; i < (row?.bars[1] ?? 0); i++) {
    if (made.bars.kind[i] === RAFTER && made.bars.line[i] === line)
      rafter = { from: pointOf(made.bars.from, i), to: pointOf(made.bars.to, i) };
  }
  if (rafter === null) return { min: -SLIDE_FREE_M, max: SLIDE_FREE_M };
  const s = dot3(minus3(top, rafter.from), axis.up);
  const long = dot3(minus3(rafter.to, rafter.from), axis.up);
  let [min, max] = [KEEP_IN_M - s, long - KEEP_IN_M - s];
  const own = legEndCode(end);
  for (const leg of axis.legs) {
    if (leg.line !== line || leg.end === own) continue;
    const other = dot3(minus3(leg.top, top), axis.up);
    if (other > 0) max = Math.min(max, other - LINE_GAP_LEAST_M);
    else min = Math.max(min, other + LINE_GAP_LEAST_M);
  }
  return { min: Math.min(0, min), max: Math.max(0, max) };
}

/** What a pull of a picked leg reads: the ways it may go, how far, and the spacing it is told against. */
export function legPullOf(
  made: SteelMade,
  axis: TableAxis,
  pick: SteelPick,
  rules: { readonly spanM: number; readonly sagRodM: number },
): SteelLegPull | null {
  const leg = pickedLeg(made, pick);
  const at = leg === null ? undefined : axis.laid.lines[leg.line];
  if (leg === null || at === undefined || legEndOf(legEndCode(leg.end, leg.mid)) === null)
    return null;
  const run = runAt(axis, at) ?? [at, at];
  const own = linesIn(axis, run);
  const index = own.indexOf(at);
  const prev = own[index - 1] ?? null;
  const next = own[index + 1] ?? null;
  const top = pointOf(made.bars.to, leg.bar);
  const base = pointOf(made.bars.from, leg.bar);
  const row = made.rows[axis.table];
  const lineBars: number[] = [];
  for (let i = row?.bars[0] ?? 0; i < (row?.bars[1] ?? 0); i++)
    if (made.bars.line[i] === leg.line) lineBars.push(i);
  const slide = slideRange(made, axis, leg.line, top, leg.end);
  const low = Math.max(run[0] + KEEP_IN_M, (prev ?? -Infinity) + LINE_GAP_LEAST_M);
  const high = Math.min(run[1] - KEEP_IN_M, (next ?? Infinity) - LINE_GAP_LEAST_M);
  return {
    ...{ table: axis.table, line: leg.line, end: leg.end, mid: leg.mid },
    along: axis.along,
    up: axis.up,
    flat: axis.flat,
    base,
    top,
    lineBars,
    legBar: leg.bar,
    ...{ at, prev, next },
    alongMin: Math.min(0, low - at),
    alongMax: Math.max(0, high - at),
    slideMin: leg.end === 'top' ? 0 : slide.min,
    slideMax: leg.end === 'top' ? 0 : slide.max,
    ...rules,
  };
}

/** How far a finger moved over the floor goes along the row, and up the tilt of a foot's rafter. */
export function pullOf(pull: SteelLegPull, from: GroundPoint, to: GroundPoint) {
  const move: V3 = [to.east - from.east, to.north - from.north, 0];
  const over = flat3([pull.up[0], pull.up[1], 0]);
  return { along: dot3(move, pull.along), slide: dot3(move, over) / pull.flat };
}

/** Where a place along the row stands on the floor of a table, beside a line of its legs. */
export const placeOnAxis = (axis: TableAxis, at: number): V3 =>
  plus3(axis.origin, times3(axis.along, at));
