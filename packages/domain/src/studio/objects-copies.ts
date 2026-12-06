import type { GroundPoint } from './ground';
import type { SiteObject } from './site-objects';

/**
 * Many of one thing (`T-M05-003`, frames 12 and 13): rows of copies of a picked thing — 12 roof
 * vents on a factory, a line of AC units — and its mirror across a roof's middle line. Copies are
 * new things of their own, never found ones: a copy keeps no finder's key.
 */

/** Rows of copies: how many across and down, the picked thing counted, and the gap between them. */
export interface ObjectRows {
  readonly across: number;
  readonly down: number;
  readonly gapM: number;
}

export const OBJECT_ROWS_START: ObjectRows = { across: 3, down: 1, gapM: 0.5 };
/** At most this many across or down: 12 × 12 keeps a design far under its cap. */
export const OBJECT_ROWS_MAX = 12;
export const OBJECT_ROWS_GAP_MAX_M = 10;

/** A step along the thing's own sides, turned with it (clockwise from north). */
function along(object: SiteObject, east: number, north: number): GroundPoint {
  const rad = (-object.turnDeg * Math.PI) / 180;
  return {
    east: object.at.east + east * Math.cos(rad) - north * Math.sin(rad),
    north: object.at.north + east * Math.sin(rad) + north * Math.cos(rad),
  };
}

const copyAt = (object: SiteObject, id: string, at: GroundPoint): SiteObject => {
  const { found: _key, ...plain } = object;
  return { ...plain, id, at };
};

/**
 * The copies rows make, the picked thing first in its row and not among them: one id each, from
 * `ids`, in order; as many as `ids` holds at most.
 */
export function rowsOf(object: SiteObject, rows: ObjectRows, ids: readonly string[]): SiteObject[] {
  const across = Math.max(1, Math.min(OBJECT_ROWS_MAX, Math.round(rows.across)));
  const down = Math.max(1, Math.min(OBJECT_ROWS_MAX, Math.round(rows.down)));
  const gap = Math.max(0, Math.min(OBJECT_ROWS_GAP_MAX_M, rows.gapM));
  const stepEast = object.width.metres + gap;
  const stepNorth = object.depth.metres + gap;
  const copies: SiteObject[] = [];
  for (let row = 0; row < down; row += 1) {
    for (let col = 0; col < across; col += 1) {
      if (row === 0 && col === 0) continue;
      const id = ids[copies.length];
      if (id === undefined) return copies;
      copies.push(copyAt(object, id, along(object, col * stepEast, -row * stepNorth)));
    }
  }
  return copies;
}

/** How many copies rows make. */
export const rowsCount = (rows: ObjectRows) =>
  Math.max(1, Math.min(OBJECT_ROWS_MAX, Math.round(rows.across))) *
    Math.max(1, Math.min(OBJECT_ROWS_MAX, Math.round(rows.down))) -
  1;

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
