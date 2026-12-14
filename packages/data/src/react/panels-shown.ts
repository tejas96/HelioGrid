import {
  type PanelFault,
  type PanelKind,
  type PanelRow,
  panelSizeOf,
  type RoofScene,
  rowLayOf,
  type StudioDocument,
} from '@heliogrid/domain';
import { rowModelOf, rowSurfaceOf } from '@heliogrid/domain/studio-kernel';
import type { PanelLook, PanelRowShown, PanelsDrawn, ScenePlate } from './panels-drawn';
import type { PanelsOnOffer } from './use-panels-step';

/**
 * The design's rows as the scene draws them (`T-M05-004`), in the top view and in 3D: each at its
 * place on screen, on the roof model drawn now. A row whose roof or whose panel is gone is not drawn.
 */

const NO_PANELS_DRAWN: PanelsDrawn = { rows: [], placing: [], walked: [], waysUp: [] };

const NO_CUT: ReadonlySet<number> = new Set();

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
  return { id, kind: row.kind, look, way: row.way, hold: row.hold, size, model, cut: NO_CUT };
}

/** The rows drawn on the roofs of `document`, as `scene` stands them. */
function panelRowsShown(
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

/** The tops of the roofs a layout is being worked out for, each flat piece of them at its height. */
function platesOf(
  roofs: ReadonlySet<string>,
  document: StudioDocument,
  scene: RoofScene,
): readonly ScenePlate[] {
  return document.roofs.flatMap((roof, index): readonly ScenePlate[] => {
    if (!roofs.has(roof.id)) return [];
    const sides = scene.faces.filter((face) => face.roof === index);
    if (sides.length > 0) return sides.map((face) => ({ corners: face.corners }));
    const up = scene.levels[index]?.topM ?? 0;
    return [{ corners: roof.corners.map((corner) => ({ ...corner, up })) }];
  });
}

/** The rows with the panels marked that no longer fit; a row with none is the same object. */
function withCuts(
  rows: readonly PanelRowShown[],
  faults: readonly PanelFault[],
): readonly PanelRowShown[] {
  if (faults.length === 0) return rows;
  const cuts = new Map<string, Set<number>>();
  for (const { row, cell } of faults) cuts.set(row, (cuts.get(row) ?? new Set()).add(cell));
  return rows.map((row) => {
    const cut = cuts.get(row.id);
    return cut === undefined ? row : { ...row, cut };
  });
}

/** Everything the scene draws of the step: the design's rows, and what stands on offer. */
export function panelsDrawnOf(
  shown: StudioDocument | null,
  scene: RoofScene,
  offer: PanelsOnOffer,
  faults: readonly PanelFault[],
): PanelsDrawn {
  if (shown === null) return NO_PANELS_DRAWN;
  const { card, kind, roofs, ways } = offer;
  const { rows = [], kinds = [], safety } = shown.panels ?? {};
  const placed = card === null ? rows : rows.filter((row) => !roofs.has(row.on));
  const topOf = (on: string) =>
    scene.levels[shown.roofs.findIndex((roof) => roof.id === on)]?.topM ?? 0;
  // What stands on offer: the card's layout, or the free places for panels that no longer fit.
  const drafts = card?.rows ?? offer.cut?.elsewhere ?? [];
  const offered =
    kind === null
      ? []
      : panelRowsShown(
          drafts.map((row) => ({ ...row, kind: kind.id })),
          [kind],
          shown,
          scene,
          'offer',
        );
  const standing = withCuts(panelRowsShown(placed, kinds, shown, scene, 'real'), faults);
  return {
    rows: [...standing, ...offered],
    placing: card?.view.status === 'placing' ? platesOf(roofs, shown, scene) : [],
    walked: (ways ?? []).flatMap((way) =>
      way.strips.map((strip) => ({ strip, upM: topOf(way.on) })),
    ),
    waysUp:
      ways === null && card === null
        ? []
        : (safety?.waysUp ?? []).map((way) => ({ at: way.at, upM: topOf(way.on) })),
  };
}
