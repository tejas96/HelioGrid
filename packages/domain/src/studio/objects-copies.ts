import type { GroundPoint } from './ground';
import type { ObjectRows, SiteObject } from './site-objects';

/** A thing kept in rows is many of one thing too: its own module, read from here. */
export * from './objects-rows';

/**
 * Many of one thing (`T-M05-003`, frames 12 and 13): the rows Rows starts from (kept on the thing
 * as one, `objects-rows.ts`), and a thing's mirror across a roof's middle line — a new thing of its
 * own, never a found one: a copy keeps no finder's key.
 */

/** Rows' first numbers on a thing alone: three across, half a metre apart. */
export const OBJECT_ROWS_START: ObjectRows = { across: 3, down: 1, gapM: 0.5 };

const copyAt = (object: SiteObject, id: string, at: GroundPoint): SiteObject => {
  const { found: _key, ...plain } = object;
  return { ...plain, id, at };
};

/** The roof's middle line nearest a tap: through the roof's middle, along the side nearest the tap. */
function middleLine(corners: readonly GroundPoint[], tap: GroundPoint) {
  const middle = {
    east: corners.reduce((sum, c) => sum + c.east, 0) / corners.length,
    north: corners.reduce((sum, c) => sum + c.north, 0) / corners.length,
  };
  let best = { far: Number.POSITIVE_INFINITY, e: 1, n: 0 };
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length] as GroundPoint;
    const e = b.east - a.east;
    const n = b.north - a.north;
    const length = Math.hypot(e, n) || 1;
    const t = Math.max(
      0,
      Math.min(1, ((tap.east - a.east) * e + (tap.north - a.north) * n) / (length * length)),
    );
    const far = Math.hypot(tap.east - (a.east + t * e), tap.north - (a.north + t * n));
    if (far < best.far) best = { far, e: e / length, n: n / length };
  });
  return { middle, e: best.e, n: best.n };
}

/**
 * The thing's mirror across the roof's middle line, along the side nearest the tap: a new thing,
 * turned the mirror way.
 */
export function mirroredOf(
  object: SiteObject,
  corners: readonly GroundPoint[],
  tap: GroundPoint,
  id: string,
): SiteObject {
  const { middle, e, n } = middleLine(corners, tap);
  const de = object.at.east - middle.east;
  const dn = object.at.north - middle.north;
  const dot = de * e + dn * n;
  // Reflect across the line through the middle along (e, n).
  const at = { east: middle.east + 2 * dot * e - de, north: middle.north + 2 * dot * n - dn };
  const lineDeg = (Math.atan2(e, n) * 180) / Math.PI;
  const turned = 2 * lineDeg - object.turnDeg;
  const turnDeg = ((((turned + 180) % 360) + 360) % 360) - 180;
  return { ...copyAt(object, id, at), turnDeg: turnDeg === -180 ? 180 : turnDeg };
}
