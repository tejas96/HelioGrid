'use client';
import type { StudioView } from '@heliogrid/domain';
import { roofStepLeft } from './studio-undo-back';
import { measureClears } from './studio-views';
import { type StepsInHand, stepTaken } from './use-step-in-hand';
import { useStudioMeasure } from './use-studio-measure';
import { useStudioObjects } from './use-studio-objects';
import { useStudioPanels } from './use-studio-panels';

type Objects = Parameters<typeof useStudioObjects>[0];
type Panels = Parameters<typeof useStudioPanels>[0];
type Measure = Parameters<typeof useStudioMeasure>[0];

/**
 * The steps after the roof — the objects, then the panels — with Measure, which every step has, and
 * the way from one step into another: what is open in the step left closes first.
 */
export function useLaterSteps(
  input: Objects &
    Panels &
    Pick<Measure, 'view' | 'lidarOn' | 'scan'> & {
      readonly steps: StepsInHand;
      readonly see: (view: StudioView) => void;
      /** The Roof step's parts, closed as it is left. */
      readonly roofStep: () => Omit<Parameters<typeof roofStepLeft>[0], 'lidarAct'>;
    },
) {
  const { steps, roofStep, lidarAct, site } = input;
  const objects = useStudioObjects(input);
  const panels = useStudioPanels(input);
  const measure = useStudioMeasure({
    ...{ view: input.view, grids: site.grids, lineUp: site.lineUp, scene: input.scene },
    ...{ lidarOn: input.lidarOn, scan: input.scan, shown: input.shown, step: steps.step },
    closeOthers: () => {
      panels.screen.moves.close();
      measureClears({ ...roofStep(), objects: objects.screen.moves });
    },
  });
  const toStep = stepTaken(
    steps,
    {
      roof: () => roofStepLeft({ ...roofStep(), lidarAct }),
      objects: () => objects.screen.moves.leave(),
      panels: () => panels.screen.moves.leave(),
    },
    () => input.see('top'),
  );
  return {
    ...{ objects, panels, measure, toStep },
    stepBack: () => objects.screen.moves.back() || panels.screen.moves.back(),
    /** The Objects step's state while it is in hand. */
    objectsInHand: steps.step === 'objects' ? objects.screen.state : null,
  };
}
