import { MM_PER_M } from '../format/measurement';
import type { SteelBolt, SteelFrame, SteelJoint } from './steel';
import {
  barKindOf,
  boltAt,
  cross3,
  dot3,
  length3,
  minus3,
  plus3,
  pointOf,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotBoltKey,
  spotKindOf,
  times3,
  unit3,
  type V3,
} from './steel-maker';
import { BRACE_PAST_M } from './steel-maker-braces';
import { HOLE_END_HOLES, holeMmOf } from './steel-maker-cleat';
import { boltFor } from './steel-maker-hand';
import { askFor, type SteelRowAsk } from './steel-maker-input';
import { JOIN_PLATE_M } from './steel-maker-joins';
import { BOLT_IN_RAFTER } from './steel-maker-legs';
import { placeOf } from './steel-maker-run';
import type { SteelBarKind } from './steel-parts';

/**
 * The holes of each piece for the workshop (`T-M05-005`): each hole's distance from the piece's first
 * end and its place across the side it goes through, in whole millimetres, its size, that side, and a
 * slot where the site never lines up to the millimetre (the leg at its rafter, the purlin at its
 * cleats). Each hole is as wide as the bolt that goes through it, a person's where they set one, and
 * its clearance; two bolts of one joint are two holes. A brace's holes stand 25 mm in from its ends; a
 * drain hole stands beside each cleat in a purlin's lip; a joint plate's last bolts stand one and a
 * half holes in from the plate's ends. A leg's cleat plate is not a piece of a bar: its own holes are
 * `legCleatOf`'s.
 */

/** `web`: the tall side; `flange`: the narrow side that meets the next bar; `top`: where a clamp stands; `face`: an angle's flat. */
export type HoleSide = 'web' | 'flange' | 'top' | 'face';

export interface SteelHole {
  readonly atMm: number;
  /**
   * Across its side, from the side's middle line: on the web toward the way the section's height
   * stands, on any other side toward the piece's way crossed with it. 0 on the middle line.
   */
  readonly acrossMm: number;
  /** The hole's width. */
  readonly mm: number;
  readonly side: HoleSide;
  /** A slot: its width and its length along the piece. */
  readonly slot?: readonly [number, number];
  /** A drain hole: water out of the lip. */
  readonly drain?: true;
}

/** A brace's hole stands as far in from each of its ends as its steel passes it. */
const BRACE_IN_M = BRACE_PAST_M;
/** A cleat's bolt through the rafter's top stands this far past the cleat. */
const CLEAT_PAST_M = 0.025;
/** An end clamp's bolt stands this far outside the panel's frame. */
const END_CLAMP_OUT_M = 0.012;
/** A joint plate's inner bolts, each side of the joint; its outer ones stand by the plate's ends. */
const SPLICE_IN_M = 0.04;
/** A drain hole stands this far beside its leg's cleat, 10 mm wide. */
const DRAIN_BESIDE_M = 0.05;
const DRAIN_MM = 10;
/** How near a part stands to a piece's line to touch it, by kind. */
const REACH_M: Partial<Record<SteelSpotKind | 'brace', number>> = {
  brace: 0.06,
  bolt: 0.075,
  cleat: 0.085,
  splice: 0.06,
  mid: 0.085,
  end: 0.085,
  panel_bolt: 0.085,
};
const BRACES: readonly SteelBarKind[] = ['brace', 'cross', 'knee'];
const CARRIERS: readonly SteelBarKind[] = ['purlin', 'long', 'rafter'];
const CLAMPED: readonly SteelBarKind[] = ['purlin', 'rail'];

/** A piece as the holes read it: its first end, its way, the way its section's height stands, its length. */
interface Piece {
  readonly kind: SteelBarKind;
  readonly a: V3;
  readonly w: V3;
  readonly up: V3;
  readonly long: number;
}

/** A point on a piece: metres along it, and the way across to it. */
interface On {
  readonly s: number;
  /** The way from the piece's line to the point, square to the line. */
  readonly off: V3;
}

/** Where a point stands on a piece, when it is within `reach` of its line; `null` off it. */
function along(piece: Piece, at: V3, reach: number): On | null {
  const v = minus3(at, piece.a);
  const s = dot3(v, piece.w);
  if (s < -0.001 || s > piece.long + 0.001) return null;
  const off = minus3(v, times3(piece.w, s));
  return length3(off) < reach ? { s, off } : null;
}

/** Across a side, in whole millimetres: the web spans the section's height, every other side its width. */
function acrossOf(piece: Piece, off: V3, side: HoleSide): number {
  const height = unit3(minus3(piece.up, times3(piece.w, dot3(piece.up, piece.w))));
  const way = side === 'web' ? height : unit3(cross3(piece.w, height));
  return Math.round(dot3(off, way) * MM_PER_M) || 0;
}

/** The holes laid on one piece, kept once each by place, side and place across it. */
function holeList(piece: Piece) {
  const out = new Map<string, SteelHole>();
  const put = (on: On | number, hole: Omit<SteelHole, 'atMm' | 'acrossMm'>) => {
    const s = typeof on === 'number' ? on : on.s;
    const atMm = Math.round(s * MM_PER_M);
    if (atMm <= 0 || atMm >= Math.round(piece.long * MM_PER_M)) return;
    const acrossMm = typeof on === 'number' ? 0 : acrossOf(piece, on.off, hole.side);
    const key = `${atMm}|${hole.side}|${acrossMm}`;
    if (!out.has(key)) out.set(key, { atMm, acrossMm, ...hole });
  };
  return {
    put,
    holes: () => [...out.values()].sort((p, q) => p.atMm - q.atMm || p.acrossMm - q.acrossMm),
  };
}

type Put = ReturnType<typeof holeList>['put'];

/** A small part as the holes read it: its place, its way, its side, its bolt and the frame of its row. */
interface Spot {
  readonly at: V3;
  readonly way: V3;
  readonly side: number;
  readonly reach: number;
  readonly frame: SteelFrame;
  /** The part's own bolt; with none, its frame's for the joint. */
  readonly bolt: SteelBolt | undefined;
}

/** The hole of a part's bolt at a joint. */
const boltMm = (spot: Spot, joint: SteelJoint): number =>
  holeMmOf(spot.bolt ?? spot.frame.bolts[joint]);

/**
 * A bolt of leg to rafter, each through the part its cleat plate meets it at (`legCleatOf`): a slot in
 * the leg, so the height is set on site; round on the middle line of the rafter's web, or of a long
 * bar's.
 */
function boltHoles(piece: Piece, spot: Spot, put: Put) {
  const leg = piece.kind === 'leg';
  const inRafter = spot.side === BOLT_IN_RAFTER;
  if (leg ? inRafter : !inRafter || !CARRIERS.includes(piece.kind)) return;
  const on = along(piece, spot.at, spot.reach);
  const slot = leg ? { slot: spot.frame.slots.legMm } : {};
  if (on !== null)
    put(on, { mm: boltMm(spot, 'leg_rafter'), side: leg ? 'flange' : 'web', ...slot });
}

/** A cleat: through the rafter's top 25 mm past it, or slotted along the purlin so it slides to the panel; a drain hole beside it. */
function cleatHoles(piece: Piece, spot: Spot, put: Put) {
  if (piece.kind === 'leg') return;
  const under = piece.kind === 'rafter' || Math.abs(dot3(piece.w, spot.way)) > 0.9;
  const on = along(
    piece,
    under ? plus3(spot.at, times3(spot.way, CLEAT_PAST_M)) : spot.at,
    spot.reach,
  );
  if (on === null) return;
  const slot = piece.kind === 'purlin' && !under ? { slot: spot.frame.slots.cleatMm } : {};
  put(on, { mm: boltMm(spot, 'rafter_purlin'), side: under ? 'flange' : 'web', ...slot });
  if (piece.kind === 'purlin')
    put(on.s + DRAIN_BESIDE_M, { mm: DRAIN_MM, side: 'flange', drain: true });
}

/** A joint plate: four bolts through the bars it joins, the outer ones 1.5 holes in from its ends. */
function spliceHoles(piece: Piece, spot: Spot, put: Put) {
  const on = CARRIERS.includes(piece.kind) ? along(piece, spot.at, spot.reach) : null;
  if (on === null) return;
  const mm = boltMm(spot, 'bar_join');
  const out = JOIN_PLATE_M / 2 - (HOLE_END_HOLES * mm) / MM_PER_M;
  for (const d of [-out, -SPLICE_IN_M, SPLICE_IN_M, out]) put(on.s + d, { mm, side: 'web' });
}

/** A clamp's bolt in the bar's top: an end clamp's 12 mm outside the panel's frame. */
function clampHoles(piece: Piece, spot: Spot, put: Put, end: boolean) {
  if (!CLAMPED.includes(piece.kind)) return;
  const out = end ? spot.side * END_CLAMP_OUT_M : 0;
  const on = along(piece, plus3(spot.at, times3(spot.way, out)), spot.reach);
  if (on !== null) put(on, { mm: boltMm(spot, 'clamp'), side: 'top' });
}

/** A bolt through a panel's own hole, in the top of the purlin or the short rail under it. */
function panelBoltHoles(piece: Piece, spot: Spot, put: Put) {
  const on = CLAMPED.includes(piece.kind) ? along(piece, spot.at, spot.reach) : null;
  if (on !== null) put(on, { mm: boltMm(spot, 'panel_bolt'), side: 'top' });
}

const SPOT_HOLES: Partial<Record<SteelSpotKind, (piece: Piece, spot: Spot, put: Put) => void>> = {
  bolt: boltHoles,
  cleat: cleatHoles,
  splice: spliceHoles,
  mid: (piece, spot, put) => clampHoles(piece, spot, put, false),
  end: (piece, spot, put) => clampHoles(piece, spot, put, true),
  panel_bolt: panelBoltHoles,
};

/** The holes a small part makes in a piece it touches. */
function spotHoles(made: SteelMade, piece: Piece, frame: SteelFrame, i: number, put: Put) {
  const kind = spotKindOf(made.spots.kind[i] as number);
  const holes = kind === null ? undefined : SPOT_HOLES[kind];
  const reach = kind === null ? undefined : REACH_M[kind];
  if (holes === undefined || reach === undefined) return;
  const spot = {
    at: pointOf(made.spots.at, i),
    way: pointOf(made.spots.along, i),
    side: made.spots.side[i] as number,
    reach,
    frame,
    bolt: boltAt(made, spotBoltKey(made.spots, i)),
  };
  holes(piece, spot, put);
}

/** A table as its pieces' holes read it: its parts, its frame, and the brace bolt of each of its lines. */
interface Table {
  readonly row: SteelRowMade;
  readonly frame: SteelFrame;
  readonly braceMm: (line: number) => number;
}

/** The holes a brace makes in a leg it is bolted to. */
function braceHoles(made: SteelMade, piece: Piece, table: Table, j: number, put: Put) {
  const kind = barKindOf(made.bars.kind[j] as number);
  if (kind === null || !BRACES.includes(kind)) return;
  const a = pointOf(made.bars.from, j);
  const b = pointOf(made.bars.to, j);
  const w = unit3(minus3(b, a));
  const mm = table.braceMm(made.bars.line[j] as number);
  for (const hole of [plus3(a, times3(w, BRACE_IN_M)), minus3(b, times3(w, BRACE_IN_M))]) {
    const on = along(piece, hole, REACH_M.brace ?? 0);
    if (on !== null) put(on, { mm, side: kind === 'brace' ? 'web' : 'flange' });
  }
}

function pieceHoles(made: SteelMade, table: Table, i: number): SteelHole[] {
  const kind = barKindOf(made.bars.kind[i] as number);
  if (kind === null) return [];
  const { row, frame } = table;
  const a = pointOf(made.bars.from, i);
  const long = made.bars.long[i] as number;
  const w = unit3(minus3(pointOf(made.bars.to, i), a));
  const piece: Piece = { kind, a, w, up: pointOf(made.bars.up, i), long };
  const { put, holes } = holeList(piece);
  if (BRACES.includes(kind)) {
    const mm = table.braceMm(made.bars.line[i] as number);
    put(BRACE_IN_M, { mm, side: 'face' });
    put(long - BRACE_IN_M, { mm, side: 'face' });
    return holes();
  }
  if (kind === 'leg')
    for (let j = row.bars[0]; j < row.bars[1]; j++) braceHoles(made, piece, table, j, put);
  for (let j = row.spots[0]; j < row.spots[1]; j++) spotHoles(made, piece, frame, j, put);
  return holes();
}

/**
 * The holes of every bar, by its place in `made.bars`; a bar of a row whose frame is gone has none.
 * `asks` are the tables as the maker read them: a person's brace bolt on a line sizes its holes.
 */
export function steelHolesOf(
  made: SteelMade,
  frames: readonly SteelFrame[],
  asks: readonly SteelRowAsk[],
): SteelHole[][] {
  const out: SteelHole[][] = Array.from({ length: made.bars.count }, () => []);
  for (const row of made.rows) {
    const frame = frames.find((one) => one.id === row.frame);
    if (frame === undefined) continue;
    const hand = askFor(asks, row)?.hand ?? null;
    const braceMm = (line: number) =>
      holeMmOf(boltFor(frame, hand, 'brace', placeOf(row.ids[line] ?? null)));
    const table = { row, frame, braceMm };
    for (let i = row.bars[0]; i < row.bars[1]; i++) out[i] = pieceHoles(made, table, i);
  }
  return out;
}
