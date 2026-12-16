import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { rowMovedTo, rowReplaced, rowSplit } from './panel-row-edit';
import type { RowLay } from './panel-rows';
import type { PanelRow } from './panels';
import { rowsMoved } from './panels-edit';
import type { SteelSection } from './steel';

/**
 * A row split where the slab under it has a joint (`T-M05-005`, §7.1, `E04`): the two halves of the
 * house move apart and back, so no bar may cross. The cut falls in the gap between two panels nearest
 * the joint, by the Panels step's own split, and the halves stand the frame's split gap apart. And the
 * sizes a bolt is offered in (`M20`) and how deep it goes in a slab (`M13`).
 */

/** A row's way along itself, flat and one long; its first panel edge; and how long it is. */
function axisOf(row: Pick<PanelRow, 'at'>, lay: RowLay) {
  const along = lay.sides[0]?.along ?? { east: 1, north: 0 };
  const flat = Math.hypot(along.east, along.north) || 1;
  const u = { east: along.east / flat, north: along.north / flat };
  const half = lay.wideM / 2;
  const first = { east: row.at.east - u.east * half, north: row.at.north - u.north * half };
  return { u, first, wide: lay.wideM };
}

/** Where a segment crosses another, as a share of the first; `null` where they do not meet. */
function crossShare(a: GroundPoint, b: GroundPoint, c: GroundPoint, d: GroundPoint): number | null {
  const r = { east: b.east - a.east, north: b.north - a.north };
  const s = { east: d.east - c.east, north: d.north - c.north };
  const across = r.east * s.north - r.north * s.east;
  if (Math.abs(across) < 1e-9) return null;
  const q = { east: c.east - a.east, north: c.north - a.north };
  const t = (q.east * s.north - q.north * s.east) / across;
  const v = (q.east * r.north - q.north * r.east) / across;
  return t >= 0 && t <= 1 && v >= 0 && v <= 1 ? t : null;
}

/**
 * The columns before the cut where a slab joint crosses a row's middle line: the gap between two panels
 * nearest it; `null` where the joint misses the row or it has one column.
 */
export function slabJointCutOf(
  row: Pick<PanelRow, 'at' | 'across'>,
  lay: RowLay,
  joint: readonly GroundPoint[],
): number | null {
  if (row.across < 2) return null;
  const { u, first, wide } = axisOf(row, lay);
  const last = { east: first.east + u.east * wide, north: first.north + u.north * wide };
  for (let i = 0; i + 1 < joint.length; i++) {
    const t = crossShare(first, last, joint[i] as GroundPoint, joint[i + 1] as GroundPoint);
    if (t === null) continue;
    const pitch = lay.size.alongM + lay.gapM;
    const cut = Math.round((t * wide + lay.gapM / 2) / pitch);
    return Math.min(row.across - 1, Math.max(1, cut));
  }
  return null;
}

/**
 * *Split it* (`E04`): the row as two at `first` columns, by the Panels step's split — each half takes
 * its own steel — then each half moved away from the cut so the two stand `apartM` apart. `null` past
 * the rows a design holds.
 */
export function steelSplitAtJoint(
  document: StudioDocument,
  row: PanelRow,
  lay: RowLay,
  newId: string,
  first: number,
  apartM: number,
): StudioDocument | null {
  const pieces = rowSplit(row, lay, newId, first);
  if (pieces.length < 2) return null;
  const split = rowReplaced(document, row.id, pieces, lay);
  if (split === null) return null;
  const { u } = axisOf(row, lay);
  const step = Math.max(0, apartM - lay.gapM) / 2;
  const moved = pieces.map((piece, i) => {
    const way = i === 0 ? -step : step;
    return rowMovedTo(piece, {
      east: piece.at.east + u.east * way,
      north: piece.at.north + u.north * way,
    });
  });
  return rowsMoved(split, moved);
}

/** Bolt lengths a joint is offered in, mm (ISO 4017's usual lengths). */
const BOLT_LONGS_MM = [20, 30, 40, 50, 60, 80, 100, 120, 150, 200, 300] as const;
/** Past the parts it holds, a bolt takes its nut, two washers and a thread or two: its size and this. */
const BOLT_PAST_MM = 6;
/** The section shapes a bolt goes all the way through: a closed one, wall and hollow and wall. */
const CLOSED: readonly string[] = ['square', 'box', 'pipe'];

/** How much of a part a bolt goes through, mm: a closed section whole, an open one its web. */
const gripOf = (size: Pick<SteelSection, 'shape' | 'b' | 't'> | null): number =>
  size === null ? 0 : CLOSED.includes(size.shape) ? size.b : size.t;

/**
 * The lengths a bolt of size `d` is offered in through these parts (`M20`): one too short for what it
 * goes through is not offered — a square tube of 50 mm starts at 80 mm. The length it has now stays
 * in the list.
 */
export function boltLongsFor(
  d: number,
  through: readonly (Pick<SteelSection, 'shape' | 'b' | 't'> | null)[],
  now: number,
  count = 4,
): number[] {
  const least = through.reduce((sum, size) => sum + gripOf(size), 0) + d + BOLT_PAST_MM;
  const fit = BOLT_LONGS_MM.filter((long) => long >= least).slice(0, count);
  return [...new Set([...fit, now])].sort((a, b) => a - b);
}

/** How deep a slab bolt goes (`M13`, §7.4): its own length, at most this share of the slab. */
export const boltDepthMm = (anchorMm: number, slabMm: number, share: number): number =>
  Math.min(anchorMm, Math.round(slabMm * share));
