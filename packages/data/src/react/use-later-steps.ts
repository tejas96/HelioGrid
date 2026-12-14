'use client';
import type { StepInHand, StudioStep, StudioView } from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import type { ChangeAt } from './panels-screen-view';
import type { RowInBar } from './row-hand-view';
import { objectsHolderOf } from './size-card';
import { roofStepLeft } from './studio-undo-back';
import { measureClears } from './studio-views';
import { type StepsInHand, stepTaken } from './use-step-in-hand';
import { useStudioMeasure } from './use-studio-measure';
import { useStudioObjects } from './use-studio-objects';
import { useStudioPanels } from './use-studio-panels';

type Objects = Parameters<typeof useStudioObjects>[0];
type Panels = Parameters<typeof useStudioPanels>[0];
type Measure = Parameters<typeof useStudioMeasure>[0];

/** What holds a number in the Panels step: a distance of the row in hand. */
const rowHolderOf = (row: RowInBar | null): string | null =>
  row === null || row.typing === null ? null : `row:${row.id}:${row.typing.side}`;

/**
 * The steps after the roof — the objects, then the panels — with Measure, which every step has, and
 * the way from one step into another: what is open in the step left closes first.
 */
export function useLaterSteps(
  input: Objects &
    Omit<Panels, 'leadsBack' | 'changeAt' | 'comeBack'> &
    Pick<Measure, 'view' | 'lidarOn' | 'scan'> & {
      readonly steps: StepsInHand;
      readonly see: (view: StudioView) => void;
      /** The roofs a person has still to check. */
      readonly roofsWaiting: number;
      /** A roof's sheet, or the number of it that is to change. */
      readonly openRoof: (at: Extract<ChangeAt, { readonly roof: string }>) => void;
      /** The Roof step's parts, closed as it is left. */
      readonly roofStep: () => Omit<Parameters<typeof roofStepLeft>[0], 'lidarAct'>;
    },
) {
  const { steps, roofStep, lidarAct, site, roofsWaiting } = input;
  const objects = useStudioObjects(input);
  // Another step opened from the Panels step, to change what is in the way of a panel there.
  const [leadsBack, setLeadsBack] = useState(false);
  const panels = useStudioPanels({
    ...input,
    leadsBack: leadsBack && steps.step !== 'panels',
    changeAt: (at) => {
      toStep('thing' in at || 'step' in at ? 'objects' : 'roof');
      setLeadsBack(true);
      if ('thing' in at) objects.screen.moves.pick(at.thing);
      if ('roof' in at) input.openRoof(at);
    },
    comeBack: () => toStep('panels'),
  });
  const measure = useStudioMeasure({
    ...{ view: input.view, grids: site.grids, lineUp: site.lineUp, scene: input.scene },
    ...{ lidarOn: input.lidarOn, scan: input.scan, shown: input.shown, step: steps.step },
    closeOthers: () => {
      panels.screen.moves.close();
      measureClears({ ...roofStep(), here: steps.step, objects: objects.screen.moves });
    },
  });
  const take = stepTaken(
    steps,
    {
      roof: () => roofStepLeft({ ...roofStep(), lidarAct }),
      objects: () => {
        objects.screen.moves.leave();
        return true;
      },
      panels: () => {
        panels.screen.moves.leave();
        return true;
      },
    },
    () => input.see('top'),
  );
  /** `false` where the step in hand stays. */
  const toStep = (next: StepInHand): boolean => {
    const taken = take(next);
    if (taken) setLeadsBack(false);
    return taken;
  };
  /** The Objects step's state while it is in hand. */
  const objectsInHand = steps.step === 'objects' ? objects.screen.state : null;
  const { cutCount } = panels.screen;
  const rail = useMemo(() => {
    const toCheck: Partial<Record<StudioStep, number>> = { roof: roofsWaiting, panels: cutCount };
    return steps.rail.map((place) => ({ ...place, toCheck: toCheck[place.step] ?? 0 }));
  }, [steps.rail, cutCount, roofsWaiting]);
  return {
    ...{ objects, panels, measure, toStep, rail },
    stepBack: () => objects.screen.moves.back() || panels.screen.moves.back(),
    /** With nothing left open in a step opened from the Panels step, the way back is *Back to Panels*. */
    tripBack: () => leadsBack && steps.step !== 'panels' && toStep('panels'),
    ...{
      objectsInHand,
      numberHolder: objectsHolderOf(objectsInHand) ?? rowHolderOf(panels.screen.row),
    },
  };
}
