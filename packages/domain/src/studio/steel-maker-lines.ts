import type { LegEnd, PartId, SteelLine } from './steel';
import { legEndCode, placeOn, type SteelNote, sizeB } from './steel-maker';
import { clashAt } from './steel-maker-input';
import type { FrameRun } from './steel-maker-run';

/**
 * Where the leg lines of a run stand (`T-M05-005`, §7.1 rules 3 and 4): the fewest that keep each
 * span inside the rule, the ends hanging a fifth of a span and never more than a third; on the beams
 * below where a person marked them; moved along the row off what a foot must not stand on.
 */

/** The end that hangs past the last leg: at most a third of a span (Unirac, IronRidge). */
const END_SHARE_MOST = 1 / 3;
/** A run this short gets a line at each end, this share in. */
const SHORT_RUN_M = 0.9;
const SHORT_IN = 0.15;
/** A line moved off a thing may make a span this much longer than the rule. */
export const SPAN_SLACK_M = 0.25;
/** A line moves in steps this long, at most this share of a span, and stays this far inside its run. */
const MOVE_STEP_M = 0.05;
const MOVE_REACH = 0.6;
const KEEP_IN_M = 0.08;
/** Beams that cross the row more slanting than this run along it: a spreader beam, an engineer's. */
const ALONG_COS = 0.5;

/** A line of a run: where it stands, its id and slides where a hand wrote it down. */
export interface RunLine {
  readonly x: number;
  readonly id: PartId | null;
  readonly hand: boolean;
  readonly front: number;
  readonly back: number;
  readonly mid: readonly number[];
}

/** The fewest stations that keep each span at most `span`, the ends hanging `share` of it, or `endM`. */
export function stationsOf(w: number, span: number, share: number, endM: number | null): number[] {
  if (w < SHORT_RUN_M) return [w * SHORT_IN, w * (1 - SHORT_IN)];
  let n = 1;
  if (endM !== null) {
    n = Math.max(1, Math.ceil((w - 2 * endM) / span - 1e-9));
    const s = (w - 2 * endM) / n;
    if (s > 0) return Array.from({ length: n + 1 }, (_, i) => endM + s * i);
  }
  while (w / (n + 2 * END_SHARE_MOST) > span + 1e-9) n++;
  const s = Math.min(span, w / (n + 2 * share));
  const end = (w - n * s) / 2;
  return Array.from({ length: n + 1 }, (_, i) => end + s * i);
}

/** Where each beam below crosses the run, along it; `along` where they run with the row. */
function beamsAcross(run: FrameRun): number[] | 'along' {
  const beams = run.roof?.beams;
  if (!beams) return [];
  const turn = (beams.deg * Math.PI) / 180;
  // Square to the beams, seen from above.
  const m = [Math.cos(turn), -Math.sin(turn)] as const;
  const { a, corner } = run.table;
  const ma = m[0] * a[0] + m[1] * a[1];
  if (Math.abs(ma) < ALONG_COS) return 'along';
  const base = m[0] * (beams.from[0] - corner[0]) + m[1] * (beams.from[1] - corner[1]);
  const [lo, hi] = [run.x0 * ma - base, run.x1 * ma - base].sort((p, q) => p - q) as [
    number,
    number,
  ];
  const out: number[] = [];
  for (let k = Math.ceil(lo / beams.every); k * beams.every <= hi; k++) {
    out.push((base + k * beams.every) / ma);
  }
  return out.sort((p, q) => p - q);
}

/** Lines on the beams below: the fewest that keep each bay at the span; `null` where none can. */
function onBeams(at: readonly number[], run: FrameRun): number[] | null {
  const end = run.span * END_SHARE_MOST;
  const reach = (from: number, most: number) =>
    at.filter((x) => x > from + 1e-6 && x <= most).at(-1);
  const lines: number[] = [];
  let last = reach(run.x0 - 1e-6, run.x0 + end);
  while (last !== undefined) {
    lines.push(last);
    if (run.x1 - last <= end) return lines;
    last = reach(last, last + run.span);
  }
  return null;
}

const plainLine = (x: number): RunLine => ({
  x,
  id: null,
  hand: false,
  front: 0,
  back: 0,
  mid: [],
});

function handLine(line: SteelLine): RunLine {
  return {
    x: line.at,
    id: line.id,
    hand: line.hand === true,
    front: line.front ?? 0,
    back: line.back ?? 0,
    mid: line.mid ?? [],
  };
}

/** The lines the run starts from: a hand's, the beams', or the stations. */
function startLines(run: FrameRun, notes: SteelNote[]): RunLine[] {
  const { hand, frame } = run.ask;
  if (hand?.lines !== undefined) {
    return hand.lines.filter((l) => l.at >= run.x0 - 1e-6 && l.at <= run.x1 + 1e-6).map(handLine);
  }
  const wantsBeams = run.roof?.onBeams === true || run.tall;
  const across = wantsBeams ? beamsAcross(run) : [];
  if (across === 'along') notes.push({ kind: 'beams_along' });
  const snapped = Array.isArray(across) && across.length > 0 ? onBeams(across, run) : null;
  if (Array.isArray(across) && across.length > 0 && snapped === null)
    notes.push({ kind: 'beams_apart' });
  if (snapped !== null) return snapped.map(plainLine);
  if (wantsBeams && run.roof?.beams === null) notes.push({ kind: 'beams_unknown' });
  const endM = hand?.endM?.metres ?? frame.endM?.metres ?? null;
  const w = run.x1 - run.x0;
  return stationsOf(w, run.span, frame.endShare.share, endM).map((x) => plainLine(run.x0 + x));
}

/** A line's slide of the foot at one place up the tilt. */
export function slideOf(line: RunLine, end: LegEnd, mid: number): number {
  if (end === 'front') return line.front;
  if (end === 'middle') return line.mid[mid] ?? 0;
  return end === 'back' ? line.back : 0;
}

/** The feet of a line that stand on this side: a tent's second side stands on the first's top legs. */
export const ownLegs = (run: FrameRun) =>
  run.legsAt.filter(({ end }) => !(run.side === 1 && end === 'top'));

/** Where a leg's foot stands, seen from above, for a line at `x`. */
export function footPlace(run: FrameRun, x: number, s: number) {
  const beside = (sizeB(run.sizes.leg) + sizeB(run.sizes.rafter)) / 2;
  return placeOn(run.table, x + beside, s, run.hRaf);
}

/** The first foot of a line that meets something, with what it meets. */
export function lineClash(run: FrameRun, line: RunLine, x = line.x) {
  if (run.roof === undefined) return null;
  for (const { s, end, mid } of ownLegs(run)) {
    const why = clashAt(run.roof, footPlace(run, x, s + slideOf(line, end, mid)), run.half);
    if (why !== null) return { why, end, mid };
  }
  return null;
}

/** Whether a line may stand at `x`: inside its run, both its spans in the rule, its feet clear. */
function standsAt(
  run: FrameRun,
  line: RunLine,
  x: number,
  prev: number | null,
  next: number | null,
) {
  const most = run.span + SPAN_SLACK_M;
  if (x < run.x0 + KEEP_IN_M || x > run.x1 - KEEP_IN_M) return false;
  if ((prev !== null && x - prev > most) || (next !== null && next - x > most)) return false;
  return lineClash(run, line, x) === null;
}

/** A line off what it meets: the shortest way along the row that keeps both its spans in the rule. */
function moved(run: FrameRun, line: RunLine, prev: number | null, next: number | null) {
  for (let k = 1; k * MOVE_STEP_M < run.span * MOVE_REACH; k++) {
    for (const sign of [1, -1]) {
      const x = line.x + sign * k * MOVE_STEP_M;
      if (standsAt(run, line, x, prev, next)) return x;
    }
  }
  return null;
}

/** Each line of a run where it stands at last, with what moved and what could not (rule 4). */
export function linesOf(run: FrameRun, notes: SteelNote[], first: number): RunLine[] {
  const start = startLines(run, notes);
  const out: RunLine[] = [];
  for (const [i, line] of start.entries()) {
    const clash = lineClash(run, line);
    // A line a person put stands where they put it; its foot is marked.
    const to =
      clash === null || line.hand
        ? null
        : moved(run, line, out.at(-1)?.x ?? null, start[i + 1]?.x ?? null);
    if (clash !== null && to === null) {
      notes.push({
        kind: 'stuck',
        line: first + i,
        end: legEndCode(clash.end, clash.mid),
        why: clash.why,
      });
    } else if (clash !== null && to !== null) {
      notes.push({ kind: 'moved', line: first + i, why: clash.why, by: to - line.x });
    }
    out.push(to === null ? line : { ...line, x: to });
  }
  return out;
}

/** A tent's second side stands on the first side's lines, seen from its own end of the row. */
export const mirrored = (lines: readonly RunLine[], wide: number): RunLine[] =>
  lines.map((line) => ({ ...line, x: wide - line.x })).reverse();
