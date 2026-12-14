/**
 * The studio's steps, in the order a design is made. The site comes first: its place, name and
 * supply are set before the studio opens, and its step is how a person goes back to change them.
 */
export const STUDIO_STEPS = [
  'site',
  'roof',
  'objects',
  'panels',
  'structure',
  'wiring',
  'result',
] as const;
export type StudioStep = (typeof STUDIO_STEPS)[number];

/** Why a step is locked: it needs a closed roof to stand on; or no person works in it yet. */
export const STEP_LOCKS = ['needs_roof', 'not_ready'] as const;
export type StepLock = (typeof STEP_LOCKS)[number];

export interface StepPlace {
  readonly step: StudioStep;
  /** The step in hand. */
  readonly here: boolean;
  /** `null`: the step is open. */
  readonly lock: StepLock | null;
  /** The step a press on it takes in hand; `null` for the site, and for one no person works in yet. */
  readonly opens: StepInHand | null;
  /** How many of its things a person must look at: panels a later change left with no place. */
  readonly toCheck: number;
}

/**
 * The steps a person works in today: the roof, what stands on and round it (`T-M05-003`), then the
 * panels (`T-M05-004`). A place that acts by the step in hand answers for each of them in a
 * `Record<StepInHand, …>`, so a new step does not build until every place has its answer.
 */
export const STEPS_IN_HAND = ['roof', 'objects', 'panels'] as const satisfies readonly StudioStep[];
export type StepInHand = (typeof STEPS_IN_HAND)[number];

/** Whether a step is one a person works in, so a press on it opens it. */
const isStepInHand = (step: StudioStep): step is StepInHand =>
  (STEPS_IN_HAND as readonly StudioStep[]).includes(step);

/**
 * The step a design opens on: a layout that stands on roofs with nothing left to check is what a person
 * comes back to; every other design goes on with its roof.
 */
export const openingStep = (panelRows: number, roofsWaiting: number): StepInHand =>
  panelRows > 0 && roofsWaiting === 0 ? 'panels' : 'roof';

/**
 * The step rail: the site done and always open to change; the roof; the objects and the panels once
 * a roof is closed; and each step after them, not ready yet.
 */
export function stepRail(roofClosed: boolean, inHand: StepInHand = 'roof'): readonly StepPlace[] {
  const here = roofClosed ? inHand : 'roof';
  return STUDIO_STEPS.map((step) => {
    if (step === 'site') return { step, here: false, lock: null, opens: null, toCheck: 0 };
    if (!isStepInHand(step)) {
      return { step, here: false, lock: 'not_ready', opens: null, toCheck: 0 };
    }
    const open = step === 'roof' || roofClosed;
    const lock = open ? null : 'needs_roof';
    return { step, here: step === here, lock, opens: step, toCheck: 0 };
  });
}

/**
 * Whether the step in hand shows a step's work: its own and every step's before it, never a later
 * step's — back in the Roof step the roof shows as it was, with no thing the Objects step added.
 * What a later step made is kept, unseen, until that step is opened again.
 */
export function stepShows(here: StudioStep, work: StudioStep): boolean {
  return STUDIO_STEPS.indexOf(work) <= STUDIO_STEPS.indexOf(here);
}
