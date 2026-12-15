import {
  barKindOf,
  flat3,
  pointOf,
  type SteelMade,
  type SteelRowMade,
  spotKindOf,
} from './steel-maker';
import {
  askFor,
  floorAt,
  type P2,
  type SteelRoofSite,
  type SteelRowAsk,
  type SteelSite,
} from './steel-maker-input';

/**
 * Where the installer puts the tape (`T-M05-005`): for each table the roof corner where two real walls
 * meet and reach past its legs, so no tape hangs in the air; each leg along the wall and in from it, a
 * leg past the wall's end measured on from the last leg the wall reaches ("9 + 2.47"), both diagonals
 * to square it, and the start block: the foot at the floor's highest point, set first, every other
 * levelled to it. Rows of one corner stand together, and their legs are numbered on from each other. A
 * table no corner reaches — a roof with no walls — is named apart: the person taps two points.
 */

/** A corner of two walls nearer a right angle than this counts. */
const SQUARE_SIN = 0.9;
/** A leg must stand this far along and in from a corner for the tape to reach it. */
const LEG_CLEAR_M = 0.1;
/** Going past a wall's end costs this many times more than going far. */
const PAST_COST = 12;
/** Legs of one line up the table stand within this of each other, across. */
const SAME_LINE_M = 0.3;
const SAME_PLACE_M = 0.06;
/** Two legs a diagonal apart stand at least this far apart in from the wall. */
const DIAGONAL_LEAST_M = 0.2;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MM = 1_000;

const unit2 = (a: P2): P2 => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};
const dot2 = (a: P2, b: P2) => a[0] * b[0] + a[1] * b[1];

/** A place the tape may start: its point, its two walls' ways and the length free along each. */
interface Spot {
  readonly corner: number;
  readonly at: P2;
  readonly a: P2;
  readonly b: P2;
  readonly la: number;
  readonly lb: number;
}

export interface SteelCornerLeg {
  readonly bar: number;
  readonly along: number;
  readonly in: number;
  /** Its number on the leg plan, from 1. */
  readonly n: number;
  /** Past the wall's end: measured on from leg `n`, `more` metres along. */
  readonly from?: { readonly n: number; readonly more: number };
  /** How far its floor stands under the start block's, mm. */
  readonly dropMm: number;
}

export interface SteelCorner {
  readonly row: number;
  /** The roof's corner, by its place in the outline; −1 for one a person chose. */
  readonly corner: number;
  readonly letter: string;
  readonly at: P2;
  readonly alongWay: P2;
  readonly inWay: P2;
  readonly wallAlong: number;
  readonly wallIn: number;
  readonly legs: readonly SteelCornerLeg[];
  /** A leg stands past a wall's end. */
  readonly past: boolean;
  /** The longest diagonal by its legs' numbers, its metres, and the other diagonal. */
  readonly square: { readonly a: number; readonly b: number; readonly m: number } | null;
  readonly cross: { readonly a: number; readonly b: number } | null;
  /**
   * The leg at the floor's highest point, set first and every other levelled to it, and the height of
   * the table's blocks (its first block's: a hand may give one leg another).
   */
  readonly start: { readonly bar: number; readonly blockMm: number | null } | null;
  readonly cost: number;
}

/** The corners of a roof where two walls meet nearly square, and a person's own. */
function spotsOf(roof: SteelRoofSite): Spot[] {
  const { ring, sideIn } = roof;
  const n = ring.length;
  const area = ring.reduce(
    (q, p, i) => q + p[0] * (ring[(i + 1) % n] as P2)[1] - (ring[(i + 1) % n] as P2)[0] * p[1],
    0,
  );
  const turn = Math.sign(area);
  const out: Spot[] = [];
  ring.forEach((v, i) => {
    const [next, prev] = [ring[(i + 1) % n] as P2, ring[(i + n - 1) % n] as P2];
    const [inA, inB] = [sideIn[i] ?? 0, sideIn[(i + n - 1) % n] ?? 0];
    const a = unit2([next[0] - v[0], next[1] - v[1]]);
    const b = unit2([prev[0] - v[0], prev[1] - v[1]]);
    if (inA <= 0 || inB <= 0 || (a[0] * b[1] - a[1] * b[0]) * turn <= SQUARE_SIN) return;
    const at: P2 = [v[0] + a[0] * inB + b[0] * inA, v[1] + a[1] * inB + b[1] * inA];
    const la = Math.hypot(next[0] - v[0], next[1] - v[1]) - inB - (sideIn[(i + 1) % n] ?? 0);
    const lb = Math.hypot(prev[0] - v[0], prev[1] - v[1]) - inA - (sideIn[(i + n - 2) % n] ?? 0);
    out.push({ corner: i, at, a, b, la, lb });
  });
  for (const own of roof.starts) {
    const a = unit2([own.toward[0] - own.at[0], own.toward[1] - own.at[1]]);
    const b: P2 = turn >= 0 ? [-a[1], a[0]] : [a[1], -a[0]];
    out.push({
      corner: -1,
      at: own.at,
      a,
      b,
      la: Number.POSITIVE_INFINITY,
      lb: Number.POSITIVE_INFINITY,
    });
  }
  return out;
}

/** The legs of a table: each one's bar and where its foot stands. */
function legsOf(made: SteelMade, row: SteelRowMade) {
  const out: { bar: number; at: P2 }[] = [];
  for (let i = row.bars[0]; i < row.bars[1]; i++) {
    if (barKindOf(made.bars.kind[i] as number) !== 'leg') continue;
    const base = pointOf(made.bars.from, i);
    out.push({ bar: i, at: [base[0], base[1]] });
  }
  return out;
}

/** The best corner for one table: every leg in reach, the least past a wall's end, the nearest. */
function bestFor(spots: readonly Spot[], legs: readonly { bar: number; at: P2 }[], dir: P2) {
  let best: {
    spot: Spot;
    A: P2;
    B: P2;
    wallA: number;
    wallB: number;
    legs: { bar: number; along: number; in: number }[];
    cost: number;
  } | null = null;
  for (const spot of spots) {
    const first = Math.abs(dot2(spot.a, dir)) > Math.abs(dot2(spot.b, dir));
    const [A, B] = first ? [spot.a, spot.b] : [spot.b, spot.a];
    const [wallA, wallB] = first ? [spot.la, spot.lb] : [spot.lb, spot.la];
    const placed = legs.map(({ bar, at }) => {
      const v: P2 = [at[0] - spot.at[0], at[1] - spot.at[1]];
      return { bar, along: dot2(v, A), in: dot2(v, B) };
    });
    if (placed.some((leg) => leg.along < LEG_CLEAR_M || leg.in < LEG_CLEAR_M)) continue;
    const far = Math.max(...placed.map((leg) => leg.along));
    const deep = Math.max(...placed.map((leg) => leg.in));
    const cost =
      PAST_COST * Math.max(0, far - wallA) + PAST_COST * Math.max(0, deep - wallB) + far + deep;
    if (best === null || cost < best.cost) best = { spot, A, B, wallA, wallB, legs: placed, cost };
  }
  return best;
}

/** The longest diagonal of a table's legs: two legs at least `DIAGONAL_LEAST_M` apart in from the wall. */
function longest(
  legs: readonly SteelCornerLeg[],
  ats: ReadonlyMap<number, P2>,
): SteelCorner['square'] {
  let square: SteelCorner['square'] = null;
  for (const x of legs) {
    const p = ats.get(x.bar);
    if (p === undefined) continue;
    for (const y of legs) {
      const q = ats.get(y.bar);
      if (q === undefined || x.in >= y.in - DIAGONAL_LEAST_M) continue;
      const m = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (square === null || m > square.m - 0.001) square = { a: x.n, b: y.n, m };
    }
  }
  return square;
}

/** The two diagonals of a table's legs: the longest, and the one across it. */
function diagonals(legs: readonly SteelCornerLeg[], ats: ReadonlyMap<number, P2>) {
  const square = longest(legs, ats);
  if (square === null) return { square, cross: null };
  const [x, y] = [legs.find((leg) => leg.n === square.a), legs.find((leg) => leg.n === square.b)];
  const near = (along: number, inn: number) =>
    legs.find(
      (leg) => Math.abs(leg.along - along) < SAME_PLACE_M && Math.abs(leg.in - inn) < SAME_PLACE_M,
    );
  const [x2, y2] = x && y ? [near(x.along, y.in), near(y.along, x.in)] : [undefined, undefined];
  return { square, cross: x2 && y2 ? { a: x2.n, b: y2.n } : null };
}

/** The start leg of a table: its foot at the floor's highest point, and every foot's drop under it. */
function startOf(
  made: SteelMade,
  site: SteelSite,
  ask: SteelRowAsk,
  row: SteelRowMade,
  legs: readonly { bar: number; at: P2 }[],
) {
  const deck = ask.sides[0]?.table.deck;
  const floors = new Map(
    legs.map(({ bar, at }) => [
      bar,
      deck === undefined ? 0 : floorAt(site.roofs[ask.roof], deck, at[0], at[1]),
    ]),
  );
  const top = legs.reduce<{ bar: number; z: number } | null>((best, { bar }) => {
    const z = floors.get(bar) ?? 0;
    return best === null || z > best.z + 1e-9 ? { bar, z } : best;
  }, null);
  let blockMm: number | null = null;
  for (let i = row.spots[0]; i < row.spots[1] && top !== null; i++) {
    if (spotKindOf(made.spots.kind[i] as number) !== 'block') continue;
    blockMm = made.feet[made.spots.key[i] as number]?.sizeMm[2] ?? null;
    break;
  }
  const drop = (bar: number) => Math.round(((top?.z ?? 0) - (floors.get(bar) ?? 0)) * MM);
  return { start: top === null ? null : { bar: top.bar, blockMm }, drop };
}

/**
 * The tape corner of every table that has legs, the corners lettered and the legs numbered on; and the
 * tables with legs that no corner reaches, by their place in the answer, for the person to tap two
 * points (`floors[].start`).
 */
export function steelCornersOf(
  made: SteelMade,
  site: SteelSite,
  asks: readonly SteelRowAsk[],
): { readonly corners: readonly SteelCorner[]; readonly none: readonly number[] } {
  const none: number[] = [];
  const found: Omit<SteelCorner, 'letter' | 'legs' | 'square' | 'cross'>[] = [];
  const placed = new Map<
    number,
    {
      legs: { bar: number; along: number; in: number }[];
      drop: (bar: number) => number;
      ats: Map<number, P2>;
    }
  >();
  for (const row of made.rows) {
    const ask = askFor(asks, row);
    const roof = ask === undefined ? undefined : site.roofs[ask.roof];
    const side = ask?.sides[0];
    if (ask === undefined || roof === undefined || side === undefined) continue;
    const legs = legsOf(made, row);
    if (legs.length === 0) continue;
    const a = flat3(side.table.a);
    const best = bestFor(spotsOf(roof), legs, [a[0], a[1]]);
    if (best === null) {
      none.push(row.index);
      continue;
    }
    const { start, drop } = startOf(made, site, ask, row, legs);
    const past = best.legs.some(
      (leg) => leg.along > best.wallA + 0.01 || leg.in > best.wallB + 0.01,
    );
    found.push({
      row: row.index,
      corner: best.spot.corner,
      at: best.spot.at,
      alongWay: best.A,
      inWay: best.B,
      wallAlong: best.wallA,
      wallIn: best.wallB,
      past,
      start,
      cost: best.cost,
    });
    placed.set(row.index, {
      legs: best.legs,
      drop,
      ats: new Map(legs.map(({ bar, at }) => [bar, at])),
    });
  }
  const byCost = [...found].sort((p, q) => p.cost - q.cost);
  const letters: string[] = [];
  for (const one of byCost) {
    const key = `${one.corner}|${one.at.join(',')}`;
    if (!letters.includes(key)) letters.push(key);
  }
  const letterOf = (one: (typeof found)[number]) =>
    LETTERS[letters.indexOf(`${one.corner}|${one.at.join(',')}`)] ?? '?';
  let n = 0;
  const corners = byCost
    .map((one) => ({ ...one, letter: letterOf(one) }))
    .sort((p, q) => p.letter.localeCompare(q.letter) || p.cost - q.cost)
    .map((one): SteelCorner => {
      const own = placed.get(one.row);
      const sorted = [...(own?.legs ?? [])].sort((x, y) => x.along - y.along || x.in - y.in);
      const numbered = sorted.map((leg) => ({ ...leg, n: ++n, dropMm: own?.drop(leg.bar) ?? 0 }));
      const legs = numbered.map((leg): SteelCornerLeg => {
        if (leg.along <= one.wallAlong + 0.01) return leg;
        const on = numbered
          .filter(
            (other) =>
              other.along <= one.wallAlong + 0.01 && Math.abs(other.in - leg.in) < SAME_LINE_M,
          )
          .at(-1);
        return on === undefined ? leg : { ...leg, from: { n: on.n, more: leg.along - on.along } };
      });
      return { ...one, legs, ...diagonals(legs, own?.ats ?? new Map()) };
    });
  return { corners, none };
}
