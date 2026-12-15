import type { LegEnd, PartId, SteelSize } from './steel';
import {
  flat3,
  minus3,
  placeOn,
  plus3,
  raised3,
  type SteelBarKind,
  type SteelPieces,
  sizeB,
  sizeH,
  times3,
  UP,
  unit3,
  type V3,
} from './steel-maker';
import { braceStands, sizeFor } from './steel-maker-hand';
import type { LegMade, LineMade } from './steel-maker-legs';
import { type FrameRun, placeOf } from './steel-maker-run';

/**
 * The braces of a tilted frame (`T-M05-005`, §7.1 rule 6): a crossed pair between back legs in the
 * first bay and every few bays after it, one on each face of the legs so they pass each other, and one
 * front to back at both ends, once a leg's top stands over `braceFromM`. A walk-under frame has a
 * short knee on both sides of each leg instead, each ending on a purlin or the rafter with a cleat, so
 * a person does not hit a cross. A brace is cut 25 mm longer than its holes at each end.
 */

/** Steel past each end's hole. */
export const BRACE_PAST_M = 0.025;
/** A crossed brace starts this far over a leg's foot and ends this far under its top. */
const BRACE_LOW_M = 0.06;
const BRACE_HIGH_M = 0.1;
/** A front-to-back brace starts this far over its front leg's foot. */
const CROSS_LOW_M = 0.05;
/** A plate welded over a C leg's lips where a brace meets its open side, mm (§7.1 rule 6: ours, confirm). */
export const LIP_PLATE_MM = [70, 50, 5] as const;
/** A knee across meets the rafter this share of its length along it. */
const KNEE_ALONG = 0.9;

/** A brace from hole to hole, its steel 25 mm past each. */
function brace(
  pieces: SteelPieces,
  kind: SteelBarKind,
  size: SteelSize,
  holes: readonly [V3, V3],
  up: V3,
  line?: number,
) {
  const past = times3(unit3(minus3(holes[1], holes[0])), BRACE_PAST_M);
  pieces.bar(kind, size, minus3(holes[0], past), plus3(holes[1], past), up, line);
}

const sizeAt = (run: FrameRun, id: PartId | null) =>
  sizeFor(run.ask.frame, run.ask.hand, 'brace', placeOf(id)) ?? run.sizes.brace;

/** How high a leg's top stands over the floor under it: a block counts, it lifts the leg. */
const topOver = (leg: LegMade | undefined) => (leg === undefined ? 0 : leg.top[2] - leg.floor[2]);

/** The back leg of a line: its top on a tent. */
const backOf = (line: LineMade) => line.legs.find(({ end }) => end === 'back' || end === 'top');

/** The ways a knee across a line leaves a leg: toward the back from the front, both from a middle. */
const kneeWays = (end: LegEnd): readonly number[] =>
  end === 'front' ? [1] : end === 'middle' ? [1, -1] : [-1];

/** A knee from a leg to a bar, and the cleat that holds its end. */
function knee(
  pieces: SteelPieces,
  run: FrameRun,
  size: SteelSize,
  from: V3,
  to: V3,
  up: V3,
  line: number,
) {
  brace(pieces, 'knee', size, [from, to], up, line);
  pieces.spot('cleat', to, run.table.n, up, { line, key: pieces.sizeKey(size) });
}

/** Front to back on one line: knees on a walk-under frame, a brace at both ends of the run on a low one. */
export function lineBraces(pieces: SteelPieces, run: FrameRun, line: LineMade, atEnd: boolean) {
  const back = backOf(line);
  const { rules } = run.ask.frame;
  const auto = run.tall || topOver(back) > rules.braceFromM;
  if (!braceStands(run.ask.hand, line.id, 'across', auto)) return;
  const size = sizeAt(run, line.id);
  const under = run.hRaf - sizeH(run.sizes.rafter) / 2;
  if (run.tall) {
    for (const leg of line.legs) {
      for (const way of kneeWays(leg.end)) {
        const to = placeOn(run.table, line.x, leg.s + way * rules.kneeM * KNEE_ALONG, under);
        knee(pieces, run, size, raised3(leg.top, -rules.kneeM), to, run.table.a, line.index);
      }
    }
    return;
  }
  const front = line.legs.find(({ end }) => end === 'front');
  if (!atEnd || front === undefined || back === undefined) return;
  const holes = [raised3(front.base, CROSS_LOW_M), raised3(back.top, -BRACE_HIGH_M)] as const;
  brace(pieces, 'cross', size, holes, run.table.a, line.index);
}

/** Where a knee along the row ends: on the purlin over its leg, or a sideways row's long bar. */
function kneeEnd(run: FrameRun, leg: LegMade): { readonly s: number; readonly h: number } {
  if (run.sideways) return { s: leg.s, h: run.hRaf - sizeH(run.sizes.rafter) / 2 };
  const bar = leg.end === 'front' ? run.bars[0] : run.bars.at(-1);
  return { s: bar?.s ?? leg.s, h: -sizeH(run.sizes.purlin) };
}

/** Along the row in one bay of a walk-under frame: a knee from each leg to the purlin over it. */
function bayKnees(pieces: SteelPieces, run: FrameRun, lines: readonly [LineMade, LineMade]) {
  const { rules } = run.ask.frame;
  const beside = (sizeB(run.sizes.leg) + sizeB(run.sizes.rafter)) / 2;
  const size = sizeAt(run, lines[0].id);
  for (const end of ['front', 'back', 'top'] as const) {
    lines.forEach((line, k) => {
      const leg = line.legs.find((one) => one.end === end);
      if (leg === undefined) return;
      const { s, h } = kneeEnd(run, leg);
      const to = placeOn(run.table, line.x + beside + (k === 0 ? 1 : -1) * rules.kneeM, s, h);
      knee(pieces, run, size, raised3(leg.top, -rules.kneeM), to, run.table.u, lines[0].index);
    });
  }
}

/** Along the row in one bay of a low frame: two braces crossed between the back legs, one on each face. */
function bayCross(pieces: SteelPieces, run: FrameRun, lines: readonly [LineMade, LineMade]) {
  const [l, r] = [backOf(lines[0]), backOf(lines[1])];
  if (l === undefined || r === undefined) return;
  const size = sizeAt(run, lines[0].id);
  const face = times3(flat3(run.table.u), sizeB(run.sizes.leg) / 2 + sizeB(size) / 2);
  const low = (leg: LegMade) => raised3(leg.base, BRACE_LOW_M);
  const high = (leg: LegMade) => raised3(leg.top, -BRACE_HIGH_M);
  brace(pieces, 'brace', size, [plus3(low(l), face), plus3(high(r), face)], run.table.u);
  const open: readonly [V3, V3] = [minus3(low(r), face), minus3(high(l), face)];
  brace(pieces, 'brace', size, open, run.table.u);
  // The second brace meets a C leg's open side: a plate over its lips takes each bolt.
  if (run.sizes.leg.shape !== 'c') return;
  for (const at of open)
    pieces.spot('lip_plate', at, flat3(run.table.u), UP, { line: lines[0].index });
}

/** Along the row: in the first bay and every `braceEvery` bays after it, once a back leg is tall enough. */
export function bayBraces(pieces: SteelPieces, run: FrameRun, lines: readonly LineMade[]) {
  const { rules } = run.ask.frame;
  const tallest = Math.max(0, ...lines.map((line) => topOver(backOf(line))));
  const row = run.tall || tallest > rules.braceFromM;
  const every = Math.max(1, Math.round(rules.braceEvery));
  for (let i = 0; i + 1 < lines.length; i++) {
    const pair = [lines[i], lines[i + 1]] as [LineMade, LineMade];
    if (!braceStands(run.ask.hand, pair[0].id, 'along', row && i % every === 0)) continue;
    if (run.tall) bayKnees(pieces, run, pair);
    else bayCross(pieces, run, pair);
  }
}
