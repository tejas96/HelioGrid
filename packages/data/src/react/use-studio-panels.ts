'use client';
import type { DesignDetail } from '@heliogrid/contracts';
import type {
  Coordinate,
  FormatPack,
  RoofFacts,
  RoofScene,
  StudioDocument,
} from '@heliogrid/domain';
import { useMemo } from 'react';
import type { PanelsDrawn } from './panels-drawn';
import type { PanelsScreen } from './panels-screen-view';
import { NO_PANELS_DRAWN, panelRowsShown } from './panels-shown';
import { usePanelDesign } from './use-panel-design';
import { usePanelsStep } from './use-panels-step';
import type { StepsInHand } from './use-step-in-hand';
import { useSunYield } from './use-sun-yield';

/**
 * The Panels step as the studio holds it (`T-M05-004`): the sun of the place, the design as the panel
 * maths reads it, the step's view and acts, and the rows drawn on the roofs as they are shown.
 */
export function useStudioPanels(input: {
  readonly designId: string;
  readonly formats: FormatPack;
  readonly opened: DesignDetail | null;
  readonly document: StudioDocument | null;
  /** The design as the screen shows it: its roofs, and its rows with them, at the places on screen. */
  readonly shown: StudioDocument | null;
  readonly editable: boolean;
  readonly scene: RoofScene;
  readonly facts: RoofFacts;
  readonly site: Parameters<typeof usePanelDesign>[0]['site'];
  readonly pin: Coordinate | null;
  readonly steps: StepsInHand;
}): { readonly screen: PanelsScreen; readonly drawn: PanelsDrawn } {
  const { document, shown, scene, formats, steps, editable } = input;
  const here = steps.step === 'panels';
  const roofStands = (document?.roofs.length ?? 0) > 0;
  const sun = useSunYield(input.designId, roofStands);
  const ground = usePanelDesign({
    ...{ here, document, facts: input.facts, formats, pin: input.pin, site: input.site, sun },
  });
  const screen = usePanelsStep({
    ...{ document, here, editable, ground },
    subject: input.opened?.subject ?? null,
    marksAsked: formats.panels.netMetering.marks,
  });
  const panels = steps.withPanels ? (shown?.panels ?? null) : null;
  const roofs = shown?.roofs ?? null;
  const drawn = useMemo<PanelsDrawn>(
    () =>
      panels === null || roofs === null || panels.rows.length === 0
        ? NO_PANELS_DRAWN
        : { rows: panelRowsShown(panels.rows, panels.kinds, { roofs }, scene, 'real') },
    [panels, roofs, scene],
  );
  return { screen, drawn };
}
