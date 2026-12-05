import type { ObjectShown } from '@heliogrid/data/react';
import type { GroundPoint } from '@heliogrid/domain';

/**
 * The turn handle of the picked thing in the top view (`T-M05-003`; owner 2026-12-05: a thing can
 * be turned, as in Reslink): a round mark a little past the thing's north side, as it is turned; a
 * drag round the thing turns it, in whole degrees, or in 15° steps with Shift held. Only a thing
 * added by hand that has sides to turn has one: not a round, a neighbour's outline or a find.
 */

/** The handle stands this far past the thing's side, so a finger on it never covers the thing. */
const HANDLE_OUT_M = 1.2;
/** A press this near the handle takes it: the larger of a reach on the ground and on the screen. */
const HANDLE_REACH_M = 0.4;
const HANDLE_REACH_PX = { mouse: 12, touch: 22 } as const;
const HALF = 0.5;
const HALF_TURN_DEG = 180;
const FULL_TURN_DEG = 360;
/** Shift held turns in these steps. */
const SNAP_DEG = 15;

/** The picked thing's turn handle and the thing's middle; `null` where it has none. */
export function turnHandleOf(
  shown: readonly ObjectShown[],
): { readonly handle: GroundPoint; readonly middle: GroundPoint } | null {
  const thing = shown.find((each) => each.ring === 'picked');
  if (thing === undefined || thing.id === 'ghost' || thing.id.startsWith('found:')) return null;
  if (thing.roundInPlan || thing.outline !== null) return null;
  const out = thing.depth * HALF + HANDLE_OUT_M;
  const rad = (thing.turnDeg * Math.PI) / HALF_TURN_DEG;
  return {
    handle: {
      east: thing.at.east + out * Math.sin(rad),
      north: thing.at.north + out * Math.cos(rad),
    },
    middle: thing.at,
  };
}

/** Whether a press at this point of the ground takes the handle. */
export function onTurnHandle(
  handle: GroundPoint,
  at: GroundPoint,
  metresPerPixel: number,
  touch: boolean,
): boolean {
  const reach = Math.max(
    HANDLE_REACH_M,
    HANDLE_REACH_PX[touch ? 'touch' : 'mouse'] * metresPerPixel,
  );
  return Math.hypot(at.east - handle.east, at.north - handle.north) <= reach;
}

/** The turn a pointer at this point asks for: clockwise from north, in (-180, 180]. */
export function turnTowards(middle: GroundPoint, at: GroundPoint, snap: boolean): number {
  const raw =
    (Math.atan2(at.east - middle.east, at.north - middle.north) * HALF_TURN_DEG) / Math.PI;
  const step = snap ? SNAP_DEG : 1;
  const kept = Math.round(raw / step) * step;
  return kept > HALF_TURN_DEG ? kept - FULL_TURN_DEG : kept;
}
