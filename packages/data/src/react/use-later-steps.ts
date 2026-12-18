'use client';
import type { StepInHand, StudioStep, StudioView } from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import type { ChangeAt } from './panels-screen-view';
import type { RowInBar } from './row-hand-view';
import { objectsHolderOf } from './size-card';
import { roofStepLeft } from './studio-undo-back';
import { measureClears } from './studio-views';
import { useObjectsFeet } from './use-objects-feet';
import { usePointing } from './use-pointing';
import { type StepsInHand, stepTaken } from './use-step-in-hand';
import { useStudioMeasure } from './use-studio-measure';
import { useStudioObjects } from './use-studio-objects';
import { useStudioPanels } from './use-studio-panels';
import { useStudioSteel } from './use-studio-steel';

type Objects = Parameters<typeof useStudioObjects>[0];
type Panels = Parameters<typeof useStudioPanels>[0];
type Steel = Parameters<typeof useStudioSteel>[0];
type Measure = Parameters<typeof useStudioMeasure>[0];

/** What holds a number in the Panels step: a distance of the row in hand. */
const rowHolderOf = (row: RowInBar | null): string | null =>
  row === null || row.typing === null ? null : `row:${row.id}:${row.typing.side}`;

/**
 * The steps after the roof — the objects, the panels, then the steel — with Measure, which every step
 * has, and the way from one step into another: what is open in the step left closes first.
 */
export function useLaterSteps(
  input: Objects &
    Omit<Panels, 'leadsBack' | 'changeAt' | 'comeBack'> &
    Omit<Steel, 'toStep' | 'ground'> &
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
  // The step that opened another one, to change what is in its way there: *Back to* leads to it.
  const [sentBy, setSentBy] = useState<StepInHand | null>(null);
  const panels = useStudioPanels({
    ...input,
    leadsBack: sentBy === 'panels' && steps.step !== 'panels',
    changeAt: (at) => {
      toStep('thing' in at || 'step' in at ? 'objects' : 'roof');
      setSentBy('panels');
      if ('thing' in at) objects.screen.moves.pick(at.thing);
      if ('roof' in at) input.openRoof(at);
    },
    comeBack: () => toStep(sentBy ?? 'panels'),
  });
  const steel = useStudioSteel({
    ...input,
    ground: panels.ground,
    toStep: (next) => toStep(next),
  });
  const measure = useStudioMeasure({
    ...{ view: input.view, grids: site.grids, lineUp: site.lineUp, scene: input.scene },
    ...{ lidarOn: input.lidarOn, scan: input.scan, shown: input.shown, step: steps.step },
    closeOthers: () => {
      panels.screen.moves.close();
      measureClears({ ...roofStep(), here: steps.step, objects: objects.screen.moves });
    },
  });
  const pointing = usePointing({
    ...{ document: input.shown, scene: input.scene, step: steps.step, view: input.view },
    ...{ things: objects.drawn.shown, panels: panels.drawn, steel: steel.drawn.made },
    scan: { on: input.lidarOn, grids: site.grids, lineUp: site.lineUp },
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
      structure: () => {
        steel.screen.moves.leave();
        return true;
      },
    },
    input.see,
  );
  /** `false` where the step in hand stays. */
  const toStep = (next: StepInHand): boolean => {
    const taken = take(next);
    if (taken) setSentBy(null);
    return taken;
  };
  /** The Objects step's state while it is in hand. */
  const objectsInHand = steps.step === 'objects' ? objects.screen.state : null;
  // A thing put in the Objects step that a leg now stands on: said there, and on Structure's dot.
  const feet = useObjectsFeet({
    ...{ here: steps.step === 'objects', structure: steps.step === 'structure' },
    ...{ document: input.document, facts: input.facts, formats: input.formats },
    latitude: input.pin?.latitude ?? 0,
    look: () => void toStep('structure'),
  });
  const { cutCount } = panels.screen;
  const steelCheck = steel.screen.toCheck + feet.count;
  const rail = useMemo(() => {
    // In their own step the roofs and the panels to check are said at the foot; the steel's dot also
    // stands in the head there.
    const away = (step: StudioStep, count: number) => (steps.step === step ? 0 : count);
    const toCheck: Partial<Record<StudioStep, number>> = {
      roof: away('roof', roofsWaiting),
      panels: away('panels', cutCount),
      structure: steelCheck,
    };
    return steps.rail.map((place) => ({ ...place, toCheck: toCheck[place.step] ?? 0 }));
  }, [steps.rail, steps.step, cutCount, roofsWaiting, steelCheck]);
  return {
    ...{ objects, panels, steel, measure, pointing, toStep, rail },
    /** The legs a thing put in the Objects step now stands under; `null` with none to say. */
    objectsFeet: feet.view,
    /** The step's own part stands at the foot: the Panels step's, or the Structure step's. */
    footOpen: panels.screen.footOpen || steel.screen.footOpen,
    stepBack: () =>
      objects.screen.moves.back() || panels.screen.moves.back() || steel.screen.moves.back(),
    /**
     * With nothing left open in a step opened from another, the way back is *Back to* that step. In
     * the Structure step at rest the way back leaves the step, to the panels it stands under.
     */
    tripBack: () =>
      (sentBy !== null && steps.step !== sentBy && toStep(sentBy)) ||
      (steps.step === 'structure' && toStep('panels')),
    ...{
      objectsInHand,
      numberHolder: objectsHolderOf(objectsInHand) ?? rowHolderOf(panels.screen.row),
    },
  };
}
