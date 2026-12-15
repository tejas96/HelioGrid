import type { LegEnd } from './steel';
import { placeOn, raised3, type SteelNote, type SteelPieces, sizeH, UP } from './steel-maker';
import { runBars } from './steel-maker-bars';
import { bayBraces, lineBraces } from './steel-maker-braces';
import { shieldOn } from './steel-maker-hand';
import type { SteelBand, SteelRowAsk, SteelSite } from './steel-maker-input';
import { type LineMade, lineSteel } from './steel-maker-legs';
import { linesOf, mirrored, type RunLine } from './steel-maker-lines';
import { type FrameRun, frameRunOf, runsOf } from './steel-maker-run';

/**
 * A tilted frame on legs (`T-M05-005`, §7.1): the order of work for each run of each side of a
 * table — its lines, each line's rafter and legs, the braces, the long bars and what they hold, a
 * hand's beams over a thing, sag rods, the wind shield. What a screen reads of the table comes back.
 */

/** What a table's frame gives besides its parts. */
export interface TableMade {
  readonly lines: readonly number[];
  readonly ids: readonly (string | null)[];
  readonly spans: readonly number[];
  readonly legs: number;
  readonly notes: readonly SteelNote[];
}

const NOTHING: TableMade = { lines: [], ids: [], spans: [], legs: 0, notes: [] };

const wideOf = (band: SteelBand) => band.across * (band.size.alongM + band.gapM) - band.gapM;
const deepOf = (band: SteelBand) => band.s + band.tiers * (band.size.upM + band.gapM) - band.gapM;

/** The ends of each line a hand's beam carries instead of its own leg (E02, E29). */
function bareOf(ask: SteelRowAsk, lines: readonly RunLine[]): Map<number, Set<LegEnd>> {
  const bare = new Map<number, Set<LegEnd>>();
  for (const beam of ask.hand?.beams ?? []) {
    const from = lines.findIndex((line) => line.id === beam.from);
    const to = lines.findIndex((line) => line.id === beam.to);
    if (from < 0 || to < 0) continue;
    for (let i = Math.min(from, to) + 1; i < Math.max(from, to); i++) {
      bare.set(i, new Set([...(bare.get(i) ?? []), beam.end]));
    }
  }
  return bare;
}

/** A hand's beams, from the head of one leg to the head of the other, under the rafters. */
function beams(pieces: SteelPieces, run: FrameRun, made: readonly LineMade[]) {
  for (const beam of run.ask.hand?.beams ?? []) {
    const ends = [beam.from, beam.to].map((id) => made.find((line) => line.id === id));
    const legs = ends.map((line) => line?.legs.find((leg) => leg.end === beam.end));
    const [a, b] = legs;
    if (a === undefined || b === undefined) continue;
    const drop = sizeH(run.sizes.rafter) + sizeH(beam.size) / 2;
    pieces.bar('beam', beam.size, raised3(a.top, -drop), raised3(b.top, -drop), run.table.u);
  }
}

/** Sag rods: in every bay past the rule's span, and where a hand put one (§7.4). */
function rods(pieces: SteelPieces, run: FrameRun, lines: readonly RunLine[]) {
  const first = run.bars[0];
  const last = run.bars.at(-1);
  if (run.sideways || first === undefined || last === undefined || first === last) return;
  const { rules } = run.ask.frame;
  const hand = new Set(run.ask.hand?.rods ?? []);
  lines.forEach((line, i) => {
    const next = lines[i + 1];
    if (next === undefined) return;
    if (next.x - line.x <= rules.sagRodM + 1e-6 && !(line.id !== null && hand.has(line.id))) return;
    const x = (line.x + next.x) / 2;
    const h = -sizeH(run.sizes.purlin) / 2;
    pieces.bar(
      'rod',
      null,
      placeOn(run.table, x, first.s, h),
      placeOn(run.table, x, last.s, h),
      run.table.a,
    );
  });
}

/** The wind shield along the table's upper edge (MNRE 3.7): a strip, with a small gap at both ends. */
const SHIELD_GAP_M = 0.02;
function shield(pieces: SteelPieces, run: FrameRun) {
  if (run.tent || !shieldOn(run.ask.frame, run.ask.hand)) return;
  const top = Math.max(...run.bands.map(deepOf));
  const from = placeOn(run.table, run.x0 + SHIELD_GAP_M, top, 0);
  const to = placeOn(run.table, run.x1 - SHIELD_GAP_M, top, 0);
  pieces.bar('shield', null, from, to, run.table.n);
}

/** A run past the longest run of bars: offered as two rows, split at the panel gap nearest its middle. */
function longRun(run: FrameRun, notes: SteelNote[]) {
  const band = run.bands[0] as SteelBand;
  if (run.x1 - run.x0 <= run.ask.frame.runM.metres) return;
  const pitch = band.size.alongM + band.gapM;
  const at =
    band.x + Math.round((run.x0 + run.x1) / 2 / pitch - band.x / pitch) * pitch - band.gapM / 2;
  notes.push({ kind: 'run_long', at });
}

/** One run's steel, its lines given with the table's number of each. */
function runSteel(
  pieces: SteelPieces,
  run: FrameRun,
  lines: readonly RunLine[],
  numbers: readonly number[],
  notes: SteelNote[],
) {
  const bare = bareOf(run.ask, lines);
  const made = lines.map((line, i) =>
    lineSteel(pieces, run, line, numbers[i] ?? i, notes, bare.get(i) ?? new Set()),
  );
  for (const [i, line] of made.entries())
    lineBraces(pieces, run, line, i === 0 || i === made.length - 1);
  bayBraces(pieces, run, made);
  runBars(pieces, run, lines);
  beams(pieces, run, made);
  rods(pieces, run, lines);
  shield(pieces, run);
  if (run.side === 0) longRun(run, notes);
  return made;
}

/** Two earth points a table, at its first and its last leg (§14 row 70). */
function earths(pieces: SteelPieces, made: readonly LineMade[]) {
  const ends = [made[0]?.legs[0], made.at(-1)?.legs.at(-1)];
  for (const leg of ends) if (leg !== undefined) pieces.spot('earth', leg.base, UP, UP);
}

/** A tilted frame's steel for one table. */
export function frameSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk): TableMade {
  const roof = site.roofs[ask.roof];
  // A stone slab with its beams not known: no steel is drawn (§8).
  if (roof?.onBeams === true && roof.beams === null)
    return { ...NOTHING, notes: [{ kind: 'beams_unknown' }] };
  const notes: SteelNote[] = [];
  const out = {
    lines: [] as number[],
    ids: [] as (string | null)[],
    spans: [] as number[],
    legs: 0,
  };
  const firstSide: { lines: RunLine[]; first: number }[] = [];
  const all: LineMade[] = [];
  ask.sides.forEach((side, k) => {
    const runs = runsOf(side.bands);
    runs.forEach((one, r) => {
      const run = frameRunOf(site, ask, k, one);
      if (run === null) {
        notes.push({ kind: 'no_size', part: 'frame' });
        return;
      }
      // A tent's second side stands on the first side's lines, seen from its own end of the row.
      const mate = k === 1 ? firstSide[runs.length - 1 - r] : undefined;
      const first = mate?.first ?? out.lines.length;
      const lines =
        mate === undefined
          ? linesOf(run, notes, first)
          : mirrored(mate.lines, wideOf(side.bands[0] as SteelBand));
      const numbers = lines.map((_, i) =>
        mate === undefined ? first + i : first + lines.length - 1 - i,
      );
      const made = runSteel(pieces, run, lines, numbers, notes);
      out.legs += made.reduce((sum, line) => sum + line.legs.length, 0);
      if (k > 0) return;
      firstSide.push({ lines, first });
      all.push(...made);
      lines.forEach((line, i) => {
        out.lines.push(line.x);
        out.ids.push(line.id);
        const next = lines[i + 1];
        if (next !== undefined) out.spans.push(next.x - line.x);
      });
    });
  });
  earths(pieces, all);
  // Held by bolts with no hole spacing in the panel's datasheet: the purlins stand at the clamp share.
  const holes = ask.sides.flatMap((side) => side.bands).some((band) => band.holeSpacingM === null);
  if (ask.frame.hold === 'bolts' && holes) notes.push({ kind: 'no_holes' });
  const placed = new Set(out.ids);
  ask.hand?.lines?.forEach((line, i) => {
    if (!placed.has(line.id)) notes.push({ kind: 'line_off', line: i });
  });
  return { ...out, notes };
}
