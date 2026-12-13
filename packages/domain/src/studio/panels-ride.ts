import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { clockwiseDegOf, movedWith, roofRidesOf } from './objects-ride';
import { type PanelsMove, panelsPlaced } from './panel-places';
import type { StudioPanels } from './panels';

/**
 * Panels follow their roof (`T-M05-004`). A roof moved or turned whole takes its rows, its areas and
 * its safety items with it; a roof that grows with its picture stretches where they stand and leaves
 * each panel its size. A roof reshaped, joined with one just drawn, or given a new height leaves them
 * where they are. What names a roof or a panel model that is gone is dropped by the next change
 * (`panelsTidied`), never by a read.
 */

/**
 * The design after a change, its panels gone with each roof that moved whole. A change that placed
 * the panels itself (a first true length) is left as it is.
 */
export function panelsRiding(before: StudioDocument, after: StudioDocument): StudioDocument {
  const { panels } = after;
  if (panels === undefined || panels !== before.panels || before.roofs === after.roofs)
    return after;
  const moves = new Map<string, PanelsMove>();
  for (const [id, move] of roofRidesOf(before, after)) {
    if (move === 'gone') continue;
    moves.set(id, {
      place: (point) => movedWith(point, move),
      turnDeg: clockwiseDegOf(move),
    });
  }
  if (moves.size === 0) return after;
  return { ...after, panels: panelsPlaced(panels, (id) => moves.get(id)) };
}

/**
 * The design with the panels of `roofs` stretched with them (a first true length): where each thing
 * stands is scaled, and a panel keeps its size.
 */
export function panelsSizedWith(
  document: StudioDocument,
  roofs: ReadonlySet<string>,
  scaled: (point: GroundPoint) => GroundPoint,
): StudioDocument {
  const { panels } = document;
  if (panels === undefined || roofs.size === 0) return document;
  const move: PanelsMove = { place: scaled, turnDeg: 0 };
  return { ...document, panels: panelsPlaced(panels, (id) => (roofs.has(id) ? move : undefined)) };
}

/**
 * The design without what its panels keep for a roof or a panel model that is gone. The very same
 * design when there is none.
 */
export function panelsTidied(document: StudioDocument): StudioDocument {
  const { panels } = document;
  if (panels === undefined) return document;
  const roofs = new Set(document.roofs.map((roof) => roof.id));
  const kinds = new Set(panels.kinds.map((kind) => kind.id));
  const onRoof = (item: { readonly on: string }) => roofs.has(item.on);
  const ofKind = (item: { readonly on: string; readonly kind: string }) =>
    onRoof(item) && kinds.has(item.kind);
  let changed = false;
  const only = <Item>(items: readonly Item[], stands: (item: Item) => boolean): readonly Item[] => {
    const left = items.filter(stands);
    if (left.length !== items.length) changed = true;
    return left;
  };
  const setups = only(panels.setups, ofKind).map((setup) => {
    if (setup.levelWith === undefined || roofs.has(setup.levelWith)) return setup;
    changed = true;
    const { levelWith: _gone, ...rest } = setup;
    return rest;
  });
  const { safety } = panels;
  const kept: StudioPanels = {
    ...panels,
    setups,
    rows: only(panels.rows, ofKind),
    keepFree: only(panels.keepFree, onRoof),
    safety: {
      ...safety,
      waysUp: only(safety.waysUp, onRoof),
      lines: only(safety.lines, onRoof),
      rods: only(safety.rods, onRoof),
    },
  };
  return changed ? { ...document, panels: kept } : document;
}

/** Whether the panels hold anything of their place: a site moved away clears them then. */
export function panelsHoldPlace({ panels }: StudioDocument): boolean {
  if (panels === undefined) return false;
  const { setups, rows, keepFree, safety } = panels;
  return [setups, rows, keepFree, safety.waysUp, safety.lines, safety.rods].some(
    (items) => items.length > 0,
  );
}

/**
 * What a design keeps of its panels on another site: its main panel model, the person's own choice.
 * Nothing else of them means anything there.
 */
export function panelsCleared(panels: StudioPanels): StudioPanels {
  return {
    kinds: panels.kinds.slice(0, 1),
    setups: [],
    rows: [],
    keepFree: [],
    safety: { waysUp: [], lines: [], rods: [] },
  };
}
