import {
  type GroundPoint,
  type PanelRow,
  panelSizeOf,
  rowLayOf,
  type StructureFoot,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelBarActs } from './steel-rows-view';

/**
 * A lightning rod as the Structure step shows it (`T-M05-005`): the Panels step's
 * rod, on its own foot beside the row, never on the frame; its height and how far it stands from the
 * nearest row's footprint.
 */

/**
 * A point in a row's own measure, seen from above: how far it stands along the row and across it from
 * the row's middle, and the row's width and depth; `null` without the panel's size.
 */
export function inRowOf(document: StudioDocument, row: PanelRow, at: GroundPoint) {
  const spec = document.panels?.kinds.find((kind) => kind.id === row.kind)?.spec;
  const size = spec === undefined ? null : panelSizeOf(spec, row.way);
  if (size === null) return null;
  const lay = rowLayOf(row, size);
  const along = lay.sides[0]?.along ?? { east: 1, north: 0 };
  const flat = Math.hypot(along.east, along.north) || 1;
  const u = { east: along.east / flat, north: along.north / flat };
  const off = { east: at.east - row.at.east, north: at.north - row.at.north };
  return {
    x: Math.abs(off.east * u.east + off.north * u.north),
    y: Math.abs(off.east * -u.north + off.north * u.east),
    wideM: lay.wideM,
    deepM: lay.deepM,
  };
}

/** How far a point stands from a row's footprint seen from above; `null` without the panel's size. */
function fromRowM(document: StudioDocument, row: PanelRow, at: GroundPoint): number | null {
  const own = inRowOf(document, row, at);
  if (own === null) return null;
  return Math.hypot(Math.max(0, own.x - own.wideM / 2), Math.max(0, own.y - own.deepM / 2));
}

/** The rod open at the foot, with its own acts; `null` while none is. */
export function rodActsOf(
  document: StudioDocument | null,
  foot: StructureFoot | null,
): Extract<SteelBarActs, { kind: 'rod' }> | null {
  if (foot?.kind !== 'rod' || document === null) return null;
  const rod = document.panels?.safety.rods.find((one) => one.id === foot.id);
  if (rod === undefined) return null;
  const rows = (document.panels?.rows ?? []).filter((row) => row.on === rod.on);
  const far = rows.flatMap((row) => {
    const metres = fromRowM(document, row, rod.at);
    return metres === null ? [] : [metres];
  });
  return {
    kind: 'rod',
    id: rod.id,
    heightM: rod.height.metres,
    fromRowM: far.length === 0 ? null : Math.min(...far),
  };
}

/** The first rod of a design, by id; `null` with none. */
export const firstRodOf = (document: StudioDocument | null): string | null =>
  document?.panels?.safety.rods[0]?.id ?? null;
