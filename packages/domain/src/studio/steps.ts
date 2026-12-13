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

/**
 * Why a step is locked: the objects need a closed roof to stand on; every later step needs the one
 * before it finished.
 */
export const STEP_LOCKS = ['needs_roof', 'needs_earlier_step'] as const;
export type StepLock = (typeof STEP_LOCKS)[number];

export interface StepPlace {
  readonly step: StudioStep;
  /** The step in hand. */
  readonly here: boolean;
  /** `null`: the step is open. */
  readonly lock: StepLock | null;
}

/** The steps a person works in today: the roof, then what stands on and round it (`T-M05-003`). */
export type StepInHand = Extract<StudioStep, 'roof' | 'objects'>;

/**
 * The step rail: the site done and always open to change, the step in hand — the roof, or the
 * objects once a roof is closed — and each step after them locked with its reason.
 */
export function stepRail(roofClosed: boolean, inHand: StepInHand = 'roof'): readonly StepPlace[] {
  const objectsHere = inHand === 'objects' && roofClosed;
  return STUDIO_STEPS.map((step) => {
    if (step === 'site') return { step, here: false, lock: null };
    if (step === 'roof') return { step, here: !objectsHere, lock: null };
    if (step === 'objects') {
      return { step, here: objectsHere, lock: roofClosed ? null : 'needs_roof' };
    }
    return { step, here: false, lock: 'needs_earlier_step' };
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
