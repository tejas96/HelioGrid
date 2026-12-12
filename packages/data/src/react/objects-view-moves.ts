import type { ObjectsStepEvent } from '@heliogrid/domain';
import type { ObjectShown, ObjectStands } from './objects-screen-view';

/**
 * The Objects step's view tools (owner 2026-12-05, the POC's Hide and Dims): they change nothing
 * on the design, so none is an Undo step. Measure is the studio's own (`use-studio-measure.ts`).
 */
export function viewMoves({ dispatch }: { dispatch: (event: ObjectsStepEvent) => void }) {
  return {
    toggleHidden: () => dispatch({ type: 'toggle_hidden' }),
    toggleLengths: () => dispatch({ type: 'toggle_lengths' }),
  };
}

/** Where the picked thing stands as the scene draws it: its base over the ground, and its top. */
export function standsOf(shown: readonly ObjectShown[]): ObjectStands | null {
  const thing = shown.find((each) => each.ring === 'picked');
  if (thing === undefined) return null;
  return { onRoof: thing.roof !== null, baseM: thing.footM, topM: thing.footM + thing.height };
}
