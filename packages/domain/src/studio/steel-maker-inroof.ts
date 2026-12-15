import type { RoofMaterial } from './roof-material';
import type { SceneFace } from './roof-scene';
import type { SteelInRoof } from './steel';
import {
  dot3,
  length3,
  minus3,
  placeOn,
  plus3,
  type SteelNote,
  type SteelPieces,
  times3,
  type V3,
} from './steel-maker';
import type { TableMade } from './steel-maker-frame';
import type { SteelBand, SteelRoofSite, SteelRowAsk } from './steel-maker-input';
import { onRoof } from './steel-maker-roof-site';

/**
 * An in-roof kit: standard panels set into the roof, its trays and flashing in place of the cover
 * (`T-M05-005`). No steel frame: the panels are the roof. Only on tiles, slate and shingle, at or above
 * the kit's least slope; one closed block a side, the panels touching at the kit's joint, kept the
 * kit's margin from hips, verges, the ridge and any change of slope; a panel of the kit's sizes. The
 * kit's own parts are counted from its typed table (`steel-maker-kits.ts`).
 */

/** The roofs an in-roof kit takes the place of the cover on. */
const IN_ROOF_ON: ReadonlySet<RoofMaterial> = new Set([
  'clay_tile',
  'concrete_tile',
  'stone_coated_metal_tile',
  'slate',
  'asphalt_shingle',
]);

/** The edges a block keeps the kit's margin from; an eave it may reach. */
const KEEP_FROM: ReadonlySet<string> = new Set(['hip', 'gable_end', 'ridge', 'break', 'valley']);

const MM = 1_000;
/** A gap this near the kit's joint is the joint. */
const JOIN_NEAR_M = 0.001;
/** A low edge this near the kit's own needs no change. */
const LOW_NEAR_M = 0.005;
/** Blocks of one side meet this near. */
const MEET_NEAR_M = 0.01;

const wideOf = (band: SteelBand) => band.across * (band.size.alongM + band.gapM) - band.gapM;
const deepOf = (band: SteelBand) => band.tiers * (band.size.upM + band.gapM) - band.gapM;

/** How far a point stands from a segment, in space. */
function toSegment3(a: V3, b: V3, p: V3): number {
  const ab = minus3(b, a);
  const t = Math.max(0, Math.min(1, dot3(minus3(p, a), ab) / (dot3(ab, ab) || 1)));
  return length3(minus3(p, plus3(a, times3(ab, t))));
}

/** The nearest a block's corners come to the edges of its side it keeps its margin from. */
function marginOf(face: SceneFace, corners: readonly V3[]): number {
  let least = Number.POSITIVE_INFINITY;
  face.edges.forEach((kind, i) => {
    if (!KEEP_FROM.has(kind)) return;
    const [a, b] = [face.corners[i], face.corners[(i + 1) % face.corners.length]];
    if (a === undefined || b === undefined) return;
    const [p, q]: [V3, V3] = [
      [a.east, a.north, a.up],
      [b.east, b.north, b.up],
    ];
    for (const c of corners) least = Math.min(least, toSegment3(p, q, c));
  });
  return least;
}

/** A band with every place filled and its panels at the kit's joint. */
const closed = (band: SteelBand, joinM: number) =>
  band.filled.size === band.across * band.tiers && Math.abs(band.gapM - joinM) <= JOIN_NEAR_M;

/**
 * The in-roof tables of each side that do not make one closed block together: their bands must
 * share their ends along the row and meet up the slope at the kit's joint.
 */
export function openBlocksOf(asks: readonly SteelRowAsk[]): Set<number> {
  const open = new Set<number>();
  const bySide = new Map<SceneFace | null, SteelRowAsk[]>();
  for (const ask of asks) bySide.set(ask.face, [...(bySide.get(ask.face) ?? []), ask]);
  for (const group of bySide.values()) {
    const lead = group[0]?.sides[0];
    if (group.length < 2 || lead === undefined) continue;
    const joinM = (group[0]?.frame.inRoof?.joinMm.value ?? 0) / MM;
    const blocks = group
      .flatMap((ask) => (ask.sides[0]?.bands ?? []).map((band) => ({ ask, band })))
      .map(({ ask, band }) => {
        const corner = placeOn(ask.sides[0]?.table ?? lead.table, band.x, band.s, 0);
        const off = minus3(corner, lead.table.corner);
        const [x, s] = [dot3(off, lead.table.a), dot3(off, lead.table.u)];
        return { ask, x0: x, x1: x + wideOf(band), s0: s, s1: s + deepOf(band) };
      })
      .sort((p, q) => p.s0 - q.s0);
    const first = blocks[0];
    const meets = blocks.every(
      (block, i) =>
        first !== undefined &&
        Math.abs(block.x0 - first.x0) <= MEET_NEAR_M &&
        Math.abs(block.x1 - first.x1) <= MEET_NEAR_M &&
        (i === 0 || Math.abs(block.s0 - (blocks[i - 1]?.s1 ?? 0) - joinM) <= MEET_NEAR_M),
    );
    if (!meets) for (const block of blocks) open.add(block.ask.index);
  }
  return open;
}

/** Whether a panel's sides fit the kit's window of sizes. */
function inWindow(band: SteelBand, kit: SteelInRoof): boolean {
  const within = (m: number, [lo, hi]: readonly [number, number]) =>
    m * MM >= lo - 1e-6 && m * MM <= hi + 1e-6;
  const long = Math.max(band.size.alongM, band.size.upM);
  const short = Math.min(band.size.alongM, band.size.upM);
  return within(long, kit.panelMm.long) && within(short, kit.panelMm.short);
}

/** One band's trays under each panel and its flashing round the block; what it says into `notes`. */
function bandKit(
  pieces: SteelPieces,
  ask: SteelRowAsk,
  band: SteelBand,
  kit: SteelInRoof,
  notes: SteelNote[],
) {
  const table = ask.sides[0]?.table;
  if (table === undefined) return;
  if (!closed(band, kit.joinMm.value / MM)) notes.push({ kind: 'block_open' });
  const [w, d] = [wideOf(band), deepOf(band)];
  const at = (x: number, s: number) => onRoof(table, ask.lowM, band.x + x, band.s + s);
  const corners = [at(0, 0), at(w, 0), at(w, d), at(0, d)];
  const margin = ask.face === null ? Number.POSITIVE_INFINITY : marginOf(ask.face, corners);
  if (margin < kit.edgeMm.value / MM - 1e-6) notes.push({ kind: 'block_margin', m: margin });
  for (const cell of band.filled) {
    const [k, p] = [Math.floor(cell / band.across), cell % band.across];
    const x = p * (band.size.alongM + band.gapM) + band.size.alongM / 2;
    const s = k * (band.size.upM + band.gapM) + band.size.upM / 2;
    pieces.spot('tray', at(x, s), table.n, table.a, { long: band.size.alongM });
  }
  corners.forEach((from, i) => {
    const way = minus3(corners[(i + 1) % corners.length] as V3, from);
    const along = times3(way, 1 / (length3(way) || 1));
    pieces.spot('flashing', plus3(from, times3(way, 0.5)), table.n, along, { long: length3(way) });
  });
}

/** Why an in-roof kit stops short on this row's roof; `null` where it may be laid. */
function kitWaits(ask: SteelRowAsk, roof: SteelRoofSite): SteelNote | null {
  const kit = ask.frame.inRoof;
  const table = ask.sides[0]?.table;
  if (!IN_ROOF_ON.has(roof.material) || table === undefined)
    return { kind: 'no_frame', why: 'not_here', material: roof.material };
  if (kit === undefined) return { kind: 'asks', fact: 'maker' };
  const slope = (Math.atan(Math.hypot(table.deck.b, table.deck.c)) * 180) / Math.PI;
  if (roof.shape === 'flat' || slope < kit.leastDeg.value - 1e-9)
    return { kind: 'no_frame', why: 'too_flat', material: roof.material };
  if (!(ask.sides[0]?.bands ?? []).every((band) => inWindow(band, kit)))
    return { kind: 'no_frame', why: 'kit_size', material: roof.material };
  return null;
}

/** The kit's trays under each panel and its flashing round the block, for one row. */
export function inRoofSteel(
  pieces: SteelPieces,
  ask: SteelRowAsk,
  roof: SteelRoofSite,
  open: ReadonlySet<number>,
): TableMade {
  const notes: SteelNote[] = [];
  const out: TableMade = { lines: [], ids: [], spans: [], legs: 0, notes };
  const waits = kitWaits(ask, roof);
  const kit = ask.frame.inRoof;
  if (waits !== null || kit === undefined) {
    if (waits !== null) notes.push(waits);
    return out;
  }
  if (open.has(ask.index)) notes.push({ kind: 'block_open' });
  const said: SteelNote[] = [];
  for (const band of ask.sides[0]?.bands ?? []) bandKit(pieces, ask, band, kit, said);
  // Each thing once a table, the nearest margin of its bands.
  if (
    said.some((note) => note.kind === 'block_open') &&
    !notes.some((note) => note.kind === 'block_open')
  )
    notes.push({ kind: 'block_open' });
  const margins = said.flatMap((note) => (note.kind === 'block_margin' ? [note.m] : []));
  if (margins.length > 0) notes.push({ kind: 'block_margin', m: Math.min(...margins) });
  // The panels lie in the roof's plane: the row's low edge becomes the kit's own.
  const low = kit.lowMm.value / MM;
  if (Math.abs(low - ask.lowM) > LOW_NEAR_M) notes.push({ kind: 'low_set', m: low });
  return out;
}
