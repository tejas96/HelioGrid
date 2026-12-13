import type { GroundPoint } from './ground';
import { farFromRing, insideRings } from './panel-quads';
import { LEVEL_GROUND, type RowGround } from './panel-rows';
import { type Plane, planeOf } from './roof-cuts';
import type { RoofScene, SceneFace } from './roof-scene';

/**
 * The surface a saved row stands on (`T-M05-004`). The design does not name it, because a side of a
 * roof has no name of its own: a row's middle finds it, and a row whose side has gone from under it
 * still stands on the nearest one, so it is drawn where a person can see that it no longer fits.
 */

export interface RowSurface {
  /** Its place among its roof's sides; `null` on a flat roof. */
  readonly side: number | null;
  readonly ground: RowGround;
  /** How high it stands above the datum at a place. */
  readonly deck: Plane;
}

const DEGREES = 180 / Math.PI;
const FULL_TURN = 360;

/** The slope and the fall of a plane. */
export function groundOf(deck: Plane): RowGround {
  return {
    slopeDeg: Math.atan(Math.hypot(deck.b, deck.c)) * DEGREES,
    downDeg: (Math.atan2(-deck.b, -deck.c) * DEGREES + FULL_TURN) % FULL_TURN,
  };
}

/** The side of a roof a place lies on: the one under it, else the nearest. */
function sideUnder(sides: readonly SceneFace[], at: GroundPoint): number {
  const under = sides.findIndex((face) => insideRings(at, [face.corners, ...face.holes]));
  if (under >= 0) return under;
  const far = sides.map((face) => farFromRing(at, face.corners));
  return far.indexOf(Math.min(...far));
}

/** The surface of roof `roof` at a place, in the model as it is drawn. */
export function rowSurfaceOf(
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  roof: number,
  at: GroundPoint,
): RowSurface {
  const sides = scene.faces.filter((face) => face.roof === roof);
  if (sides.length === 0) {
    return {
      side: null,
      ground: LEVEL_GROUND,
      deck: { a: scene.levels[roof]?.topM ?? 0, b: 0, c: 0 },
    };
  }
  const side = sideUnder(sides, at);
  const deck = planeOf((sides[side] as SceneFace).corners);
  return { side, ground: groundOf(deck), deck };
}
