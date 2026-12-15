import type { PartId } from './steel';
import {
  legEndCode,
  placeOn,
  raised3,
  type SteelNote,
  type SteelPieces,
  sizeH,
  UP,
} from './steel-maker';
import { runBars } from './steel-maker-bars';
import { bayBraces, lineBraces } from './steel-maker-braces';
import { bareOf, carryOf, handBeams, pieceLeastOf, shieldOn } from './steel-maker-hand';
import {
  bandDeepOf,
  pitchOf,
  type SteelBand,
  type SteelRowAsk,
  type SteelSite,
  sideWideOf,
} from './steel-maker-input';
import { type LineMade, lineSteel } from './steel-maker-legs';
import { linesOf, mirrored, type RunLine } from './steel-maker-lines';
import {
  type FrameRun,
  frameRunOf,
  frameSizesOf,
  purlinNotes,
  tableRunsOf,
} from './steel-maker-run';

/**
 * A tilted frame on legs (`T-M05-005`): the order of work for each run of each side of a table — its
 * lines, each line's rafter and legs, the braces, the long bars and what they hold, a hand's beams over
 * a thing, sag rods, the wind shield. What a screen reads of the table comes back.
 */

/** What a table's frame gives besides its parts. */
export interface TableMade {
  readonly lines: readonly number[];
  readonly ids: readonly (PartId | null)[];
  readonly spans: readonly number[];
  readonly legs: number;
  readonly notes: readonly SteelNote[];
}

const NOTHING: TableMade = { lines: [], ids: [], spans: [], legs: 0, notes: [] };

/**
 * One table made by `make`, with what its ask says before any maker (`SteelRowAsk.notes`). A maker
 * that fails leaves no part of the table behind and says so: the other tables stand.
 */
export function tableSafely(
  pieces: SteelPieces,
  ask: SteelRowAsk,
  make: () => TableMade,
): TableMade {
  const start = pieces.counts();
  const said = ask.notes ?? [];
  try {
    const made = make();
    return said.length === 0 ? made : { ...made, notes: [...said, ...made.notes] };
  } catch {
    pieces.backTo(start);
    return { ...NOTHING, notes: [...said, { kind: 'failed' }] };
  }
}

/** A hand's beams of one run, each from the head of one leg to the head of the other, under the rafters. */
function beams(pieces: SteelPieces, run: FrameRun, made: readonly LineMade[]) {
  for (const beam of handBeams(
    run.ask.hand,
    made.map((line) => line.id),
  )) {
    const legOf = (line: LineMade | undefined) =>
      line?.legs.find((leg) => legEndCode(leg.end, leg.mid) === beam.end);
    const [a, b] = [legOf(made[beam.from]), legOf(made[beam.to])];
    if (a === undefined || b === undefined) continue;
    const drop = sizeH(run.sizes.rafter) + sizeH(beam.size) / 2;
    pieces.bar('beam', beam.size, raised3(a.top, -drop), raised3(b.top, -drop), run.table.u);
  }
}

/** Sag rods: in every bay past the rule's span, and where a hand put one. */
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
  const top = Math.max(...run.bands.map((band) => band.s + bandDeepOf(band)));
  const from = placeOn(run.table, run.x0 + SHIELD_GAP_M, top, 0);
  const to = placeOn(run.table, run.x1 - SHIELD_GAP_M, top, 0);
  pieces.bar('shield', null, from, to, run.table.n);
}

/** A run past the longest run of bars: offered as two rows, split at the panel gap nearest its middle. */
function longRun(run: FrameRun, notes: SteelNote[]) {
  const band = run.bands[0] as SteelBand;
  if (run.x1 - run.x0 <= run.ask.frame.runM.metres) return;
  const pitch = pitchOf(band);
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
  const bare = bareOf(
    handBeams(
      run.ask.hand,
      lines.map((line) => line.id),
    ),
  );
  const made = lines.map((line, i) =>
    lineSteel(pieces, run, line, numbers[i] ?? i, notes, bare.get(i) ?? new Set()),
  );
  for (const [i, line] of made.entries())
    lineBraces(pieces, run, line, i === 0 || i === made.length - 1);
  bayBraces(pieces, run, made);
  runBars(pieces, run, lines, numbers, notes);
  beams(pieces, run, made);
  rods(pieces, run, lines);
  shield(pieces, run);
  if (run.side === 0) longRun(run, notes);
  return made;
}

/** Two earth points a table, at its first and its last leg (ours, confirm). */
function earths(pieces: SteelPieces, made: readonly LineMade[]) {
  const ends = [made[0]?.legs[0], made.at(-1)?.legs.at(-1)];
  for (const leg of ends) if (leg !== undefined) pieces.spot('earth', leg.base, UP, UP);
}

/** What a table's frame says before its parts: a carried piece shorter than the shortest piece. */
function frameNotes(site: SteelSite, ask: SteelRowAsk): SteelNote[] {
  const carry = carryOf(ask.frame, site.carryM);
  const least = pieceLeastOf(ask.frame);
  return carry !== null && carry < least ? [{ kind: 'carry_short', m: carry }] : [];
}

/** The steel of a table's sides, run by run; a tent's second side stands on the first side's lines. */
function sidesSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk, notes: SteelNote[]) {
  const out = {
    lines: [] as number[],
    ids: [] as (PartId | null)[],
    spans: [] as number[],
    legs: 0,
  };
  const firstSide: { lines: RunLine[]; first: number }[] = [];
  const all: LineMade[] = [];
  const wide = sideWideOf(ask.sides[0]?.bands ?? []);
  tableRunsOf(ask).forEach((runs, k) => {
    runs.forEach((one, r) => {
      const run = frameRunOf(site, ask, k, one);
      if (run === null) return;
      // A tent's sides run over the same stretches, the second's from its own end of the row.
      const mate = k === 1 ? firstSide[runs.length - 1 - r] : undefined;
      const first = mate?.first ?? out.lines.length;
      const lines = mate === undefined ? linesOf(run, notes, first) : mirrored(mate.lines, wide);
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
  return out;
}

/** A tilted frame's steel for one table. */
export function frameSteel(pieces: SteelPieces, site: SteelSite, ask: SteelRowAsk): TableMade {
  return tableSafely(pieces, ask, () => {
    const roof = site.roofs[ask.roof];
    // A stone slab with its beams not known: no steel is drawn until a person marks them.
    if (roof?.onBeams === true && roof.beams === null)
      return { ...NOTHING, notes: [{ kind: 'beams_unknown' }] };
    const sizes = frameSizesOf(ask);
    if ('missing' in sizes)
      return { ...NOTHING, notes: [{ kind: 'no_size', part: sizes.missing }] };
    const notes: SteelNote[] = [...frameNotes(site, ask), ...purlinNotes(ask)];
    const out = sidesSteel(pieces, site, ask, notes);
    // Held by bolts with no hole spacing in the panel's datasheet: the purlins stand at the clamp share.
    const holes = ask.sides
      .flatMap((side) => side.bands)
      .some((band) => band.holeSpacingM === null);
    if (ask.frame.hold === 'bolts' && holes) notes.push({ kind: 'no_holes' });
    const placed = new Set(out.ids);
    for (const line of ask.hand?.lines ?? [])
      if (!placed.has(line.id)) notes.push({ kind: 'line_off', id: line.id });
    return { ...out, notes };
  });
}
