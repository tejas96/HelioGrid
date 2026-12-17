import {
  barKindOf,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotKindOf,
} from './steel-maker';

/**
 * What a table stands on, as the weight on its feet reads it (`T-M05-005`): its lines of supports —
 * legs up the table, or a table lying on its roof on its roof's own feet in lines along the rails they
 * hold — each support with the load it takes.
 */

/** A foot: a leg or a short rail by its place in `made.bars`, or a foot on the roof in `made.spots`. */
export type SteelFootAt =
  | { readonly bar: number; readonly spot: null }
  | { readonly bar: null; readonly spot: number };

/** The small parts a table lying on its roof stands on. */
const ROOF_FEET: ReadonlySet<SteelSpotKind> = new Set([
  'hook',
  'roof_foot',
  'hanger',
  'flashing',
  'seam_clamp',
  'bracket',
]);
/** Feet this near each other along a way stand on one rail, m. */
const ONE_RAIL_M = 0.1;

/** A leg, or where a hand's beam stands in for one: it hands its load on to the beam's two legs. */
export interface Support {
  readonly t: number;
  kg: number;
  readonly onto?: readonly [Support, Support, number];
}

/** A leg line with its supports up the table, the least `t` first, and where it stands along the row. */
export interface Line {
  readonly x: number;
  readonly supports: Support[];
}

/** A table's place of a world point, seen from side 0: `x` along the row, `t` up it, flat. */
export type Place = (e: number, n: number, z: number) => { readonly x: number; readonly t: number };

/** A point of a list of points, as a table's place. */
export const placeOf = (list: Float32Array, i: number, place: Place) =>
  place(list[3 * i] as number, list[3 * i + 1] as number, list[3 * i + 2] as number);

/** A foot as the lines read it: where it is, and the load it takes. */
export interface Stood {
  readonly at: SteelFootAt;
  readonly leg: Support;
}

/** What a table stands on: its lines, its feet, and its places as the lines read them. */
export interface Stand {
  readonly place: Place;
  readonly lines: readonly Line[];
  readonly feet: readonly Stood[];
}

/** The runs of feet along a way: a foot within `ONE_RAIL_M` of the one before stands in its run. */
function runsOf<Foot>(feet: readonly Foot[], key: (foot: Foot) => number): Foot[][] {
  const sorted = [...feet].sort((a, b) => key(a) - key(b));
  const runs: Foot[][] = [];
  let last = Number.NEGATIVE_INFINITY;
  for (const foot of sorted) {
    if (key(foot) - last > ONE_RAIL_M || runs.length === 0) runs.push([]);
    runs.at(-1)?.push(foot);
    last = key(foot);
  }
  return runs;
}

/**
 * A table lying on its roof: its roof's own feet — with none, the middle of each short rail — in
 * lines along the rails they hold. Rails along the row make lines up the table, so the places are read
 * with their ways turned: the lines' `x` is up the table, their feet's `t` along it.
 */
export function roofStand(made: SteelMade, row: SteelRowMade, place: Place): Stand | null {
  const found: { at: SteelFootAt; x: number; t: number }[] = [];
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const kind = spotKindOf(made.spots.kind[i] as number);
    if (kind !== null && ROOF_FEET.has(kind))
      found.push({ at: { bar: null, spot: i }, ...placeOf(made.spots.at, i, place) });
  }
  if (found.length === 0) {
    for (let i = row.bars[0]; i < row.bars[1]; i++) {
      if (barKindOf(made.bars.kind[i] as number) !== 'short_rail') continue;
      const [a, b] = [placeOf(made.bars.from, i, place), placeOf(made.bars.to, i, place)];
      found.push({ at: { bar: i, spot: null }, x: (a.x + b.x) / 2, t: (a.t + b.t) / 2 });
    }
  }
  if (found.length === 0) return null;
  const along = runsOf(found, (foot) => foot.t);
  const turned = along.length <= runsOf(found, (foot) => foot.x).length;
  const runs = turned ? along : runsOf(found, (foot) => foot.x);
  const feet: Stood[] = [];
  const lines = runs.map((run) => {
    const supports = run.map((foot) => {
      const leg = { t: turned ? foot.x : foot.t, kg: 0 };
      feet.push({ at: foot.at, leg });
      return leg;
    });
    const x = run.reduce((sum, foot) => sum + (turned ? foot.t : foot.x), 0) / run.length;
    return { x, supports: supports.sort((p, q) => p.t - q.t) };
  });
  const read: Place = turned
    ? (e, n, z) => {
        const { x, t } = place(e, n, z);
        return { x: t, t: x };
      }
    : place;
  return { place: read, lines: lines.sort((p, q) => p.x - q.x), feet };
}
