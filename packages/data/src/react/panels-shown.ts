import {
  type PanelKind,
  type PanelRow,
  panelSizeOf,
  type RoofScene,
  rowLayOf,
  type StudioDocument,
} from '@heliogrid/domain';
import { rowModelOf, rowSurfaceOf } from '@heliogrid/domain/studio-kernel';
import type { PanelLook, PanelRowShown, PanelsDrawn } from './panels-drawn';

/**
 * The design's rows as the scene draws them (`T-M05-004`), in the top view and in 3D: each at its
 * place on screen, on the roof model drawn now. A row whose roof or whose panel is gone is not drawn.
 */

export const NO_PANELS_DRAWN: PanelsDrawn = { rows: [] };

type RowToShow = Omit<PanelRow, 'id'> & { readonly id?: string };

/** One row standing on its roof as it is drawn; `null` where either is gone. */
function rowShown(
  row: RowToShow,
  id: string,
  kinds: readonly PanelKind[],
  roofOf: ReadonlyMap<string, number>,
  scene: RoofScene,
  look: PanelLook,
): PanelRowShown | null {
  const roof = roofOf.get(row.on);
  const spec = kinds.find((kind) => kind.id === row.kind)?.spec;
  const size = spec === undefined ? null : panelSizeOf(spec, row.way);
  if (roof === undefined || size === null) return null;
  const surface = rowSurfaceOf(scene, roof, row.at);
  const model = rowModelOf(row, rowLayOf(row, size, surface.ground), surface);
  return { id, kind: row.kind, look, way: row.way, hold: row.hold, size, model };
}

/** The rows drawn on the roofs of `document`, as `scene` stands them. */
export function panelRowsShown(
  rows: readonly RowToShow[],
  kinds: readonly PanelKind[],
  document: Pick<StudioDocument, 'roofs'>,
  scene: RoofScene,
  look: PanelLook,
): readonly PanelRowShown[] {
  const roofOf = new Map(document.roofs.map((roof, index) => [roof.id, index]));
  return rows.flatMap(
    (row, i) => rowShown(row, row.id ?? `${i}`, kinds, roofOf, scene, look) ?? [],
  );
}
