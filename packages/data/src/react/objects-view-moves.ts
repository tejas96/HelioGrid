import {
  type ObjectsStepEvent,
  type ObjectsStepState,
  objectSpotAt,
  type RoofScene,
  type SightAt,
} from '@heliogrid/domain';
import type { MeasureShown, ObjectShown, ObjectStands } from './objects-screen-view';

/**
 * The Objects step's view tools (owner 2026-12-05, the POC's Hide, Dims and Dist): they change
 * nothing on the design, so none is an Undo step.
 */
export function viewMoves({
  dispatch,
  scene,
}: {
  dispatch: (event: ObjectsStepEvent) => void;
  scene: RoofScene;
}) {
  return {
    toggleHidden: () => dispatch({ type: 'toggle_hidden' }),
    toggleLengths: () => dispatch({ type: 'toggle_lengths' }),
    measure: () => dispatch({ type: 'measure' }),
    /** A tap while Measure runs: the point under it, on a roof's top or the ground. */
    measureAt: (sight: SightAt) => {
      const spot = objectSpotAt(scene, sight);
      if (spot !== null) dispatch({ type: 'measure_at', at: { ...spot.at, upM: spot.upM } });
    },
  };
}

/** Measure as the plan draws it: its points, and the length between two; `null` with none. */
export function measureShownOf(state: ObjectsStepState): MeasureShown | null {
  if (state.job?.kind !== 'measure' || state.measure.length === 0) return null;
  const [from, to] = state.measure;
  const metres =
    from === undefined || to === undefined
      ? null
      : Math.hypot(to.east - from.east, to.north - from.north);
  return { points: state.measure, metres };
}

/** Where the picked thing stands as the scene draws it: its base over the ground, and its top. */
export function standsOf(shown: readonly ObjectShown[]): ObjectStands | null {
  const thing = shown.find((each) => each.ring === 'picked');
  if (thing === undefined) return null;
  return { onRoof: thing.roof !== null, baseM: thing.footM, topM: thing.footM + thing.height };
}
