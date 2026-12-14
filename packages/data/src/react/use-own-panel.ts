'use client';
import { cardStands, type PanelsStepState, roofArea, type StudioDocument } from '@heliogrid/domain';
import { useEffect, useMemo, useState } from 'react';
import { type PanelOffered, panelFilledIn, panelOfDesign, panelSized } from './panel-kind-of';
import type { PanelsScreen } from './panels-screen-view';
import type { PanelCatalog } from './use-panel-catalog';

/** The first panel that can be bought and laid now, in the order the catalog gives them. */
const startPanelOf = (panels: readonly PanelOffered[]): PanelOffered | null =>
  panels.find((panel) => panel.stock === null && panelSized(panel)) ?? panels[0] ?? null;

/** Past this much roof, in square metres, laying it for each panel on the shelf takes seconds. */
const BIG_SITE_M2 = 4_000;
export const bigSite = (document: StudioDocument): boolean =>
  document.roofs.reduce((sum, roof) => sum + roofArea(roof.corners), 0) > BIG_SITE_M2;

/** The panel the step lays with: the one picked here, else the design's own, else the catalog's first. */
export function useOwnPanel(
  document: StudioDocument | null,
  catalog: PanelCatalog,
  { foot, waits, filled }: Pick<PanelsStepState, 'foot' | 'waits' | 'filled'>,
) {
  const [chosen, setChosen] = useState<PanelOffered | null>(null);
  // Rows that stand say their own panel: one picked for them counts while its card is open alone, or
  // waits for the step to be taken in hand again.
  const over = cardStands(foot) || waits || (document?.panels?.rows.length ?? 0) === 0;
  useEffect(() => {
    if (!over) setChosen(null);
  }, [over]);
  const main = document?.panels?.kinds[0];
  const started = catalog.start.kind === 'ready' ? catalog.start.value : null;
  const own = useMemo(
    () =>
      (over ? chosen : null) ??
      (main === undefined ? null : panelOfDesign(main)) ??
      (started === null ? null : startPanelOf(started)),
    [over, chosen, main, started],
  );
  return {
    own: useMemo(() => (own === null ? null : panelFilledIn(own, filled[own.key])), [own, filled]),
    setChosen,
  };
}

/** Whether the company's catalog holds a panel to lay, as far as it is read. */
export function catalogState({ start, whole }: PanelCatalog): PanelsScreen['catalog'] {
  if (start.kind !== 'ready') return start.kind === 'failed' ? 'failed' : 'coming';
  return whole === 0 ? 'empty' : 'stocked';
}
