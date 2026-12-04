import type { Roof, StudioDocument } from './document';
import type { GroundPoint } from './ground';
import type { History } from './history';
import { objectsOf } from './objects-edit';
import type { SiteObject } from './site-objects';

/**
 * A thing rides with its roof (`T-M05-003`, review fix): a roof moved or turned whole takes the
 * things on it the same way, and a roof deleted takes them with it — in the same change, so one
 * Undo brings both back. A roof reshaped (a corner dragged) leaves its things where they stand. A
 * new height needs nothing here: a thing stands on its roof's top as the roof stands.
 */

/** Within a millimetre: a roof moved whole keeps every corner's place against the others. */
const SAME_M = 0.001;

/** How a roof moved whole: turned by `turnDeg` about the first corner, then shifted. */
interface RoofMove {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly turnRad: number;
}

const angle = (a: GroundPoint, b: GroundPoint) => Math.atan2(b.north - a.north, b.east - a.east);

function moved(point: GroundPoint, move: RoofMove): GroundPoint {
  const east = point.east - move.from.east;
  const north = point.north - move.from.north;
  const cos = Math.cos(move.turnRad);
  const sin = Math.sin(move.turnRad);
  return {
    east: move.to.east + east * cos - north * sin,
    north: move.to.north + east * sin + north * cos,
  };
}

/** The roof's move when every corner went the same way; `null` when it was reshaped or did not move. */
export function roofMoveOf(before: Roof, after: Roof): RoofMove | null {
  const [a0, a1] = before.corners;
  const [b0, b1] = after.corners;
  if (a0 === undefined || a1 === undefined || b0 === undefined || b1 === undefined) return null;
  if (before.corners.length !== after.corners.length) return null;
  const move = { from: a0, to: b0, turnRad: angle(b0, b1) - angle(a0, a1) };
  const still = Math.abs(a0.east - b0.east) < SAME_M && Math.abs(a0.north - b0.north) < SAME_M;
  if (still && Math.abs(move.turnRad) < 1e-6) return null;
  const whole = before.corners.every((corner, i) => {
    const there = moved(corner, move);
    const now = after.corners[i] as GroundPoint;
    return Math.abs(there.east - now.east) < SAME_M && Math.abs(there.north - now.north) < SAME_M;
  });
  return whole ? move : null;
}

const turnKept = (deg: number) => {
  const kept = ((((deg + 180) % 360) + 360) % 360) - 180;
  return kept === -180 ? 180 : kept;
};

function riding(object: SiteObject, move: RoofMove): SiteObject {
  const outline = object.outline?.map((point) => moved(point, move));
  return {
    ...object,
    at: moved(object.at, move),
    // Clockwise from north: the roof's turn, counter-clockwise in east-north, is the opposite.
    turnDeg: turnKept(object.turnDeg - (move.turnRad * 180) / Math.PI),
    ...(outline === undefined ? {} : { outline }),
  };
}

/** The roofs a roof's deletion takes with it: itself, and every roof that is part of it. */
function rideOf(before: StudioDocument, after: StudioDocument) {
  const now = new Map(after.roofs.map((roof) => [roof.id, roof]));
  const moves = new Map<string, RoofMove | 'gone'>();
  for (const roof of before.roofs) {
    const there = now.get(roof.id);
    if (there === undefined) {
      moves.set(roof.id, 'gone');
      continue;
    }
    if (there === roof) continue;
    const move = roofMoveOf(roof, there);
    if (move !== null) moves.set(roof.id, move);
  }
  return moves;
}

/**
 * The design after a change, its things riding with their roofs. The same design when nothing a
 * thing stands on moved or went.
 */
export function objectsRiding(before: StudioDocument, after: StudioDocument): StudioDocument {
  const objects = objectsOf(after);
  if (objects.length === 0 || before.roofs === after.roofs) return after;
  const moves = rideOf(before, after);
  if (moves.size === 0) return after;
  let changed = false;
  const next: SiteObject[] = [];
  for (const object of objects) {
    const move = object.on === undefined ? undefined : moves.get(object.on);
    if (move === undefined) {
      next.push(object);
      continue;
    }
    changed = true;
    if (move !== 'gone') next.push(riding(object, move));
  }
  return changed ? { ...after, objects: next } : after;
}

/**
 * A new step of the history with its things riding with their roofs, counted from the state shown
 * when the change was made. An Undo or a Redo hands back a state as it was saved, and is left as it is.
 */
export function historyWithObjectsRiding(
  before: History<StudioDocument> | null,
  next: History<StudioDocument>,
): History<StudioDocument> {
  if (before === null) return next;
  if (next.present === before.past.at(-1) || next.present === before.future[0]) return next;
  const present = objectsRiding(before.present, next.present);
  return present === next.present ? next : { ...next, present };
}
