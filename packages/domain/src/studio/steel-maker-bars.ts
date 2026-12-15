import type { PartId, SteelSize } from './steel';
import {
  placeOn,
  type SteelBarKind,
  type SteelPieces,
  sizeB,
  sizeH,
  times3,
  type V3,
} from './steel-maker';
import type { SteelBand } from './steel-maker-input';
import type { RunLine } from './steel-maker-lines';
import { BAR_PAST_M, type ClampLine, type FrameRun } from './steel-maker-run';

/**
 * The long bars of a run (`T-M05-005`, §7.1 rules 2, 7, 8, 11): purlins along the row, or a sideways
 * row's long bars and its short rails up the tilt; each bar of one stock length, joined a fifth of a
 * bay from a leg, never in the end that hangs, never in the middle of a span, never where a cleat or a
 * rail is bolted, and the joins of two bars never in one bay; the clamps on them.
 */

/** A bar joins this share of a bay from a leg. */
const JOIN_SHARE = 0.2;
/** No piece is shorter than this: the join before it moves. */
const PIECE_LEAST_M = 0.5;
/** A joint plate keeps this far from anything bolted on the bar, and steps this far to clear it. */
const PLATE_CLEAR_M = 0.16;
const PLATE_STEPS = [0, 0.05, -0.05, 0.1, -0.1, 0.15, -0.15, 0.2, -0.2];

/** A place a bar may join, and the bay it stands in. */
interface JoinSpot {
  readonly q: number;
  readonly bay: number;
}

/** A joint plate clear of anything bolted on the bar where it can be; where it cannot, where it was. */
function clearOf(q: number, bolted: readonly number[]): number {
  for (const step of PLATE_STEPS) {
    if (bolted.every((x) => Math.abs(x - q - step) >= PLATE_CLEAR_M)) return q + step;
  }
  return q;
}

/** Where a bar may join: a fifth of each bay from both its legs. */
export function joinSpots(lines: readonly number[], bolted: readonly number[]): JoinSpot[] {
  const spots: JoinSpot[] = [];
  lines.forEach((x, i) => {
    const next = lines[i + 1];
    const prev = lines[i - 1];
    if (next !== undefined) spots.push({ q: clearOf(x + (next - x) * JOIN_SHARE, bolted), bay: i });
    if (prev !== undefined)
      spots.push({ q: clearOf(x - (x - prev) * JOIN_SHARE, bolted), bay: i - 1 });
  });
  return spots;
}

interface Walked {
  readonly cuts: readonly number[];
  readonly bays: readonly number[];
}

/** The farthest place within reach a bar may join at, a bay of `avoid` only where no other bay is left. */
function farthest(
  spots: readonly JoinSpot[],
  at: number,
  to: number,
  far: number,
  avoid: readonly number[],
) {
  let best: JoinSpot | null = null;
  let kept: JoinSpot | null = null;
  for (const spot of spots) {
    if (spot.q <= at + PIECE_LEAST_M || spot.q > far || to - spot.q < PIECE_LEAST_M) continue;
    if (best === null || spot.q > best.q) best = spot;
    if (!avoid.includes(spot.bay) && (kept === null || spot.q > kept.q)) kept = spot;
  }
  return kept ?? best;
}

/**
 * A bar from `from` to `to` cut where it joins: each piece as long as a bar gives, a fifth of a bay from
 * a leg, keeping off the bays in `avoid` where another bay is in reach.
 */
function walk(
  from: number,
  to: number,
  spots: readonly JoinSpot[],
  barM: number,
  avoid: readonly number[],
): Walked {
  const cuts = [from];
  const bays: number[] = [];
  let at = from;
  while (to - at > barM + 1e-6) {
    const far = at + barM;
    const best = farthest(spots, at, to, far, avoid);
    // No place a fifth from a leg: a join where the bar ends, never leaving a piece too short.
    at = best?.q ?? Math.min(far, to - PIECE_LEAST_M);
    cuts.push(at);
    if (best !== null) bays.push(best.bay);
  }
  return { cuts: [...cuts, to], bays };
}

/** How many of a bar's joins stand in a bay an earlier bar joined in. */
const shared = (got: Walked, used: readonly number[]) =>
  got.bays.filter((bay) => used.includes(bay)).length;

/**
 * Where one bar is cut: at a hand's joins where it names them, else a fifth from a leg, off the bays an
 * earlier bar joined in where it can be, when that costs at most one piece more (§7.1 rule 7).
 */
export function barCuts(
  from: number,
  to: number,
  spots: readonly JoinSpot[],
  barM: number,
  used: number[],
  forced: readonly number[] = [],
): readonly number[] {
  const own = forced.filter((x) => x > from + PIECE_LEAST_M && x < to - PIECE_LEAST_M);
  if (own.length > 0) {
    const ends = [from, ...own.sort((p, q) => p - q), to];
    return ends.flatMap((x, i) => {
      const next = ends[i + 1];
      return next === undefined ? [x] : walk(x, next, spots, barM, []).cuts.slice(0, -1);
    });
  }
  const free = walk(from, to, spots, barM, []);
  const apart = used.length > 0 ? walk(from, to, spots, barM, used) : free;
  const better =
    apart.cuts.length <= free.cuts.length + 1 && shared(apart, used) < shared(free, used);
  const got = better ? apart : free;
  used.push(...got.bays);
  return got.cuts;
}

/** One bar run, its pieces and the joint plates between them. */
function barRun(
  pieces: SteelPieces,
  run: FrameRun,
  bar: {
    readonly s: number;
    readonly h: number;
    readonly kind: SteelBarKind;
    readonly size: SteelSize;
  },
  cuts: readonly number[],
) {
  const at = (x: number) => placeOn(run.table, x, bar.s, bar.h);
  const key = pieces.sizeKey(bar.size);
  for (let i = 0; i + 1 < cuts.length; i++) {
    pieces.bar(bar.kind, bar.size, at(cuts[i] as number), at(cuts[i + 1] as number), run.table.n);
    if (i > 0) pieces.spot('splice', at(cuts[i] as number), run.table.n, run.table.a, { key });
  }
}

/** The hand's joins of a purlin, by its id. */
const joinsOf = (run: FrameRun, id: PartId | null): number[] =>
  id === null ? [] : (run.ask.hand?.joins ?? []).filter((j) => j.purlin === id).map((j) => j.at);

const pitchOf = (band: SteelBand) => band.size.alongM + band.gapM;

/** A band's columns that stand in the run. */
function columnsIn(run: FrameRun, band: SteelBand): [number, number] {
  const p0 = Math.max(0, Math.round((run.x0 - band.x) / pitchOf(band)));
  const p1 = Math.min(
    band.across - 1,
    Math.round((run.x1 + band.gapM - band.x) / pitchOf(band)) - 1,
  );
  return [p0, p1];
}

/**
 * A clamp where two places meet, either of which may be empty: a mid clamp between two panels, an end
 * clamp at the edge of one alone. `at` gives the clamp's place from its offset to the joint's far side.
 */
export function jointClamp(
  pieces: SteelPieces,
  places: { readonly l: boolean; readonly r: boolean; readonly gap: number },
  at: (offset: number) => V3,
  up: V3,
  along: V3,
) {
  const { l, r, gap } = places;
  if (!l && !r) return;
  const offset = l && r ? -gap / 2 : l ? -gap : 0;
  pieces.spot(l && r ? 'mid' : 'end', at(offset), up, along, { side: l && r ? 0 : l ? 1 : -1 });
}

/** The clamps of one line on the purlins, at each joint of its tier along the run. */
function clampsOn(pieces: SteelPieces, run: FrameRun, { s, band, tier }: ClampLine) {
  const [p0, p1] = columnsIn(run, band);
  const filled = (p: number) => p >= p0 && p <= p1 && band.filled.has(tier * band.across + p);
  for (let j = p0; j <= p1 + 1; j++) {
    const at = (offset: number) => placeOn(run.table, band.x + j * pitchOf(band) + offset, s, 0);
    jointClamp(
      pieces,
      { l: filled(j - 1), r: filled(j), gap: band.gapM },
      at,
      run.table.n,
      run.table.a,
    );
  }
}

/** A panel's own mounting holes stand 17.5 mm in from each long side, in its frame. */
const HOLE_IN_M = 0.0175;

/** Held by bolts: four through each panel's own holes, where its purlins cross its long sides (§7.1). */
function panelBolts(pieces: SteelPieces, run: FrameRun) {
  for (const band of run.bands) {
    const [p0, p1] = columnsIn(run, band);
    for (let tier = 0; tier < band.tiers; tier++) {
      const low = band.s + tier * (band.size.upM + band.gapM);
      const ss = run.bars.map((bar) => bar.s).filter((s) => s > low && s < low + band.size.upM);
      for (let p = p0; p <= p1; p++) {
        if (!band.filled.has(tier * band.across + p)) continue;
        const left = band.x + p * pitchOf(band);
        const xs = [left + HOLE_IN_M, left + band.size.alongM - HOLE_IN_M];
        for (const [x, s] of xs.flatMap((x) => ss.map((one) => [x, one] as const))) {
          pieces.spot('panel_bolt', placeOn(run.table, x, s, 0), run.table.n, run.table.u);
        }
      }
    }
  }
}

/** The purlins of an upright run, their cleats on each rafter, and their clamps or panel bolts. */
function purlins(pieces: SteelPieces, run: FrameRun, lines: readonly RunLine[], used: number[]) {
  const { purlin } = run.sizes;
  const xs = lines.map((line) => line.x);
  const spots = joinSpots(xs, xs);
  const cleat = pieces.sizeKey(run.sizes.brace);
  for (const bar of run.bars) {
    const [from, to] = [bar.x0 - BAR_PAST_M, bar.x1 + BAR_PAST_M];
    const cuts = barCuts(from, to, spots, run.barM, used, joinsOf(run, bar.id));
    barRun(pieces, run, { s: bar.s, h: -sizeH(purlin) / 2, kind: 'purlin', size: purlin }, cuts);
    lines.forEach((line, i) => {
      if (line.x < from || line.x > to) return;
      const at = placeOn(run.table, line.x, bar.s - sizeB(purlin) / 2, -sizeH(purlin));
      pieces.spot('cleat', at, run.table.n, times3(run.table.u, -1), { line: i, key: cleat });
    });
  }
  if (run.ask.frame.hold === 'bolts') panelBolts(pieces, run);
  else for (const line of run.clamps) clampsOn(pieces, run, line);
}

/** One short rail up the tilt of a sideways run, its clamps at each tier's joint, its cleat on each long bar. */
function sidewaysRail(pieces: SteelPieces, run: FrameRun, band: SteelBand, x: number) {
  const { purlin } = run.sizes;
  const pd = band.size.upM + band.gapM;
  const deep = band.tiers * pd - band.gapM;
  const p = Math.floor((x - band.x) / pitchOf(band));
  const low = placeOn(run.table, x, band.s - BAR_PAST_M, -sizeH(purlin) / 2);
  const high = placeOn(run.table, x, band.s + deep + BAR_PAST_M, -sizeH(purlin) / 2);
  pieces.bar('rail', purlin, low, high, run.table.n);
  const filled = (k: number) => k >= 0 && k < band.tiers && band.filled.has(k * band.across + p);
  for (let k = 0; k <= band.tiers; k++) {
    const at = (offset: number) => placeOn(run.table, x, band.s + k * pd + offset, 0);
    jointClamp(
      pieces,
      { l: filled(k - 1), r: filled(k), gap: band.gapM },
      at,
      run.table.n,
      run.table.u,
    );
  }
  const key = pieces.sizeKey(run.sizes.brace);
  for (const bar of run.bars) {
    const at = placeOn(run.table, x - sizeB(purlin) / 2, bar.s, -sizeH(purlin));
    pieces.spot('cleat', at, run.table.n, times3(run.table.a, -1), { key });
  }
}

/** A sideways run: long bars on the legs, short rails up the tilt at each panel's quarter points. */
function sideways(pieces: SteelPieces, run: FrameRun, lines: readonly RunLine[], used: number[]) {
  const band = run.bands[0] as SteelBand;
  const [p0, p1] = columnsIn(run, band);
  const share = run.ask.frame.clampShare.share;
  const rails = Array.from(
    { length: p1 - p0 + 1 },
    (_, k) => band.x + (p0 + k) * pitchOf(band),
  ).flatMap((left) => [left + band.size.alongM * share, left + band.size.alongM * (1 - share)]);
  const spots = joinSpots(
    lines.map((line) => line.x),
    rails,
  );
  for (const bar of run.bars) {
    const cuts = barCuts(bar.x0 - BAR_PAST_M, bar.x1 + BAR_PAST_M, spots, run.barM, used);
    barRun(pieces, run, { s: bar.s, h: run.hRaf, kind: 'long', size: run.sizes.rafter }, cuts);
  }
  for (const x of rails) sidewaysRail(pieces, run, band, x);
}

/** The long bars and what they hold, for one run. `used` keeps the bays joined in across the run's bars. */
export function runBars(pieces: SteelPieces, run: FrameRun, lines: readonly RunLine[]) {
  const used: number[] = [];
  if (run.sideways) sideways(pieces, run, lines, used);
  else purlins(pieces, run, lines, used);
}
