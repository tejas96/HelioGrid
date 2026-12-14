'use client';
import {
  type Coordinate,
  openingStep,
  panelsOf,
  type RoofFacts,
  type StepInHand,
  type StepPlace,
  type StudioDocument,
  stepRail,
  stepShows,
} from '@heliogrid/domain';
import { roofListOf, roofsWorked } from '@heliogrid/domain/studio-kernel';
import { useMemo, useState } from 'react';

/** The step a person is in, and what it shows of the steps before it (`stepShows`). */
export interface StepsInHand {
  readonly step: StepInHand;
  readonly setInHand: (step: StepInHand) => void;
  readonly rail: readonly StepPlace[];
  /** The Objects step and every later one show the things; the Roof step shows none. */
  readonly withThings: boolean;
  /** The Panels step and every later one show the panels. */
  readonly withPanels: boolean;
}

/**
 * The step a person is in, held by the studio: each step's view and the site's shade model read it,
 * so a step never shows a later step's work.
 */
export function useStepInHand(
  document: StudioDocument | null,
  facts: RoofFacts,
  pin: Coordinate | null,
): StepsInHand {
  const roofClosed = (document?.roofs.length ?? 0) > 0;
  const [inHand, setInHand] = useState<StepInHand | null>(null);
  // Once, as the design is first read: no later change takes a person to another step.
  if (inHand === null && document !== null) setInHand(openedOn(document, facts, pin));
  // With every roof gone nothing else has a place to stand on: the Roof step is in hand.
  const step: StepInHand = roofClosed ? (inHand ?? 'roof') : 'roof';
  const rail = useMemo(() => stepRail(roofClosed, step), [roofClosed, step]);
  return {
    ...{ step, setInHand, rail },
    withThings: stepShows(step, 'objects'),
    withPanels: stepShows(step, 'panels'),
  };
}

function openedOn(document: StudioDocument, facts: RoofFacts, pin: Coordinate | null): StepInHand {
  const { rows } = panelsOf(document);
  if (rows.length === 0) return openingStep(0, 0);
  const latitude = pin?.latitude ?? 0;
  const worked = roofsWorked(document, facts, latitude);
  return openingStep(rows.length, roofListOf(document, facts, worked, latitude).waiting);
}

/**
 * Into another step: what is open in the step left closes, and the next one starts in the top view,
 * where 3D waits to be asked.
 */
export function stepTaken(
  steps: Pick<StepsInHand, 'step' | 'setInHand'>,
  leave: Readonly<Record<StepInHand, () => void>>,
  toTop: () => void,
): (next: StepInHand) => void {
  return (next) => {
    if (next === steps.step) return;
    leave[steps.step]();
    steps.setInHand(next);
    toTop();
  };
}
