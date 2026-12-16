import {
  type BeamOf,
  type BraceWay,
  type LineAt,
  type PanelRow,
  type PurlinsAt,
  purlinPlacesOf,
  type SteelFrame,
  type SteelHand,
  type SteelPick,
} from '@heliogrid/domain';
import {
  barCodeOf,
  barKindOf,
  dot3,
  flat3,
  type JoinDrop,
  joinDropOf,
  minus3,
  plus3,
  pointOf,
  type SteelMade,
  spotCodeOf,
  times3,
  unit3,
  type V3,
} from '@heliogrid/domain/studio-kernel';
import { frontOf, legsOf } from './steel-legs-of';
import { steelRowAt } from './steel-number-of';
import { steelPartAt } from './steel-pick';
import type { RowsSource } from './steel-rows-of';

/**
 * What a picked part that is no leg offers, and what its acts change (`T-M05-005`, `M10`, `M14`,
 * `M15`, `E29`): a purlin's place up the panels, a brace's bay or line, a long bar's join along the
 * row, a beam's two lines. Each is read off the steel the maker made, so it names the part on screen.
 */

/** The coldest night and the hottest air of the place, °C, where its weather says them. */
export interface HeatC {
  readonly lowC: number;
  readonly highC: number;
}

const RAFTER = barCodeOf('rafter');
const PURLIN = barCodeOf('purlin');
const SPLICE = spotCodeOf('splice');
const SAME_M = 0.01;
/** A join this near a purlin's place up the rafters is that purlin's. */
const JOIN_ON_M = 0.1;

const middleOf = (made: SteelMade, i: number): V3 =>
  times3(plus3(pointOf(made.bars.from, i), pointOf(made.bars.to, i)), 1 / 2);

/** A table's ways: up its rafters, and along its front legs, with where a point stands along the row. */
function waysOf(made: SteelMade, table: number) {
  const row = made.rows[table];
  if (row === undefined) return null;
  let up: { readonly from: V3; readonly u: V3 } | null = null;
  for (let i = row.bars[0]; i < row.bars[1] && up === null; i++) {
    if (made.bars.kind[i] !== RAFTER) continue;
    const from = pointOf(made.bars.from, i);
    up = { from, u: unit3(minus3(pointOf(made.bars.to, i), from)) };
  }
  const front = frontOf(legsOf(made, row));
  const first = front[0];
  const last = front.at(-1);
  if (first === undefined || last === undefined || first === last) return null;
  const way = flat3(minus3(last.top, first.top));
  const startM = row.lines[first.line] ?? 0;
  /** Where a point stands along the row, metres, as its leg lines are measured. */
  const alongOf = (at: V3) => startM + dot3(minus3(at, first.top), way);
  return { row, up, way, alongOf };
}

/** A table's purlins, each place up its rafters and its pieces in the maker's list, lowest first. */
function purlinGroupsOf(made: SteelMade, table: number) {
  const ways = waysOf(made, table);
  if (ways?.up === null || ways === null) return null;
  const { up } = ways;
  const groups: { readonly d: number; readonly bars: number[] }[] = [];
  for (let i = ways.row.bars[0]; i < ways.row.bars[1]; i++) {
    if (made.bars.kind[i] !== PURLIN) continue;
    const d = dot3(minus3(middleOf(made, i), up.from), up.u);
    const near = groups.find((group) => Math.abs(group.d - d) < SAME_M);
    if (near === undefined) groups.push({ d, bars: [i] });
    else near.bars.push(i);
  }
  return { ways, groups: groups.sort((p, q) => p.d - q.d) };
}

/** What an act on a picked part changes, and where. */
export type PartTarget =
  | {
      readonly kind: 'purlin';
      readonly at: PurlinsAt;
      readonly index: number;
      readonly frame: SteelFrame;
      readonly row: PanelRow;
      readonly lengths: readonly number[];
    }
  | { readonly kind: 'brace'; readonly at: LineAt; readonly way: BraceWay; readonly bays: number }
  | {
      readonly kind: 'join';
      readonly at: PurlinsAt;
      readonly purlin: number;
      readonly joins: readonly number[];
      readonly index: number;
      readonly lines: readonly number[];
      readonly run: { readonly from: number; readonly to: number };
      readonly frame: SteelFrame;
    }
  | {
      readonly kind: 'beam';
      readonly row: string;
      readonly beam: BeamOf;
      readonly ids: readonly string[];
    };

/** The purlins of a row as they stand: a hand's, else as its frame lays them. */
function purlinsOfRow(
  { document }: RowsSource,
  row: PanelRow,
  frame: SteelFrame,
  hand: PurlinsHand,
) {
  if (hand !== undefined) return [...hand].map((one) => one.at).sort((a, b) => a - b);
  const spec = document?.panels?.kinds.find((kind) => kind.id === row.kind)?.spec;
  return purlinPlacesOf(frame, row, spec);
}
type PurlinsHand = readonly { readonly at: number }[] | undefined;

/** A picked part as its acts read it: the steel, the part's place in its list, its row and frame. */
interface Picked {
  readonly source: RowsSource;
  readonly made: SteelMade;
  readonly pick: SteelPick;
  readonly at: number;
  readonly row: PanelRow;
  readonly frame: SteelFrame;
  readonly hand: SteelHand | undefined;
  readonly lines: readonly number[];
}

/** How far a point stands up a table's rafters. */
const upOf = (up: { readonly from: V3; readonly u: V3 } | null, point: V3) =>
  up === null ? 0 : dot3(minus3(point, up.from), up.u);

/** A purlin, or a long bar's join on one: the purlin's place among the row's, and its joins. */
function purlinTarget(picked: Picked, join: boolean): PartTarget | null {
  const { made, pick, at, row, frame, hand } = picked;
  const found = purlinGroupsOf(made, pick.row);
  const places = purlinsOfRow(picked.source, row, frame, hand?.purlins);
  if (found === null || places === null || places.length !== found.groups.length) return null;
  const { ways, groups } = found;
  const point = join ? pointOf(made.spots.at, at) : middleOf(made, at);
  const d = upOf(ways.up, point);
  const index = groups.reduce(
    (best, group, i) =>
      Math.abs(group.d - d) < Math.abs((groups[best]?.d ?? Infinity) - d) ? i : best,
    0,
  );
  const bars = groups[index]?.bars ?? [];
  const purlins = { row: row.id, places };
  if (!join) {
    const lengths = bars.map((bar) => made.bars.long[bar] as number);
    return { kind: 'purlin', at: purlins, index, frame, row, lengths };
  }
  const table = made.rows[pick.row];
  const joins: number[] = [];
  for (let i = table?.spots[0] ?? 0; i < (table?.spots[1] ?? 0); i++) {
    const spot = pointOf(made.spots.at, i);
    const onIt = Math.abs(upOf(ways.up, spot) - (groups[index]?.d ?? 0)) < JOIN_ON_M;
    if (made.spots.kind[i] === SPLICE && onIt) joins.push(ways.alongOf(spot));
  }
  joins.sort((p, q) => p - q);
  const here = ways.alongOf(point);
  const which = joins.findIndex((x) => Math.abs(x - here) < SAME_M);
  if (which < 0) return null;
  const along = bars.flatMap((bar) =>
    [pointOf(made.bars.from, bar), pointOf(made.bars.to, bar)].map(ways.alongOf),
  );
  const run = { from: Math.min(...along), to: Math.max(...along) };
  const { lines } = picked;
  return { kind: 'join', at: purlins, purlin: index, joins, index: which, lines, run, frame };
}

/** A brace: along the bay it stands in, or front to back on its line. */
function braceTarget(picked: Picked, kind: 'cross' | 'brace' | 'knee'): PartTarget | null {
  const { made, pick, at, lines } = picked;
  const ways = waysOf(made, pick.row);
  const dir = flat3(minus3(pointOf(made.bars.to, at), pointOf(made.bars.from, at)));
  const runsAlong = ways !== null && Math.abs(dot3(dir, ways.way)) > Math.SQRT1_2;
  const way: BraceWay = kind === 'brace' || (kind === 'knee' && runsAlong) ? 'along' : 'across';
  const x = ways === null ? null : ways.alongOf(middleOf(made, at));
  const line =
    pick.line ??
    (x === null
      ? null
      : Math.max(
          0,
          lines.findLastIndex((each) => each <= x),
        ));
  if (line === null) return null;
  const place = { row: picked.row.id, lines, line, end: null, mid: 0 };
  return { kind: 'brace', at: place, way, bays: Math.max(0, lines.length - 1) };
}

/** A beam: the hand's beam it is, by its place among the beams of the row. */
function beamTarget(picked: Picked): PartTarget | null {
  const table = picked.made.rows[picked.pick.row];
  const ids = (table?.ids ?? []).filter((id) => id !== null);
  const beams = (picked.hand?.beams ?? []).filter(
    (one) => ids.includes(one.from) && ids.includes(one.to),
  );
  const beam = beams[picked.pick.nth ?? 0];
  return beam === undefined ? null : { kind: 'beam', row: picked.row.id, beam, ids };
}

/** What a picked part's acts change; `null` for a part with no act of these. */
export function partTargetOf(source: RowsSource, pick: SteelPick): PartTarget | null {
  const { document, made } = source;
  if (made === null || document === null) return null;
  const at = steelPartAt(made, pick);
  const own = steelRowAt(document, made, pick.row);
  const row = document.panels?.rows.find((one) => one.id === own?.own.row);
  const lines = made.rows[pick.row]?.lines;
  if (at === null || own === null || row === undefined || lines === undefined) return null;
  const picked = { source, made, pick, at, row, frame: own.frame, hand: own.own.hand, lines };
  if (pick.part === 'spot')
    return made.spots.kind[at] === SPLICE ? purlinTarget(picked, true) : null;
  const kind = barKindOf(made.bars.kind[at] as number);
  if (kind === 'purlin') return purlinTarget(picked, false);
  if (kind === 'cross' || kind === 'brace' || kind === 'knee') return braceTarget(picked, kind);
  return kind === 'beam' ? beamTarget(picked) : null;
}

/** What *Delete* on a join does, as the maker's own join places say. */
export function joinDropFor(target: Extract<PartTarget, { kind: 'join' }>): JoinDrop | null {
  const { frame } = target;
  const barM = Math.min(frame.barM.metres, frame.carryM?.metres ?? Infinity);
  const least = frame.rules.pieceLeastM ?? 0;
  return joinDropOf(target.lines, target.joins, target.index, target.run, barM, least);
}
