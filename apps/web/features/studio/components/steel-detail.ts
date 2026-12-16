import { STEEL_DRAW } from '@heliogrid/domain';
import type { Vector3 } from 'three';

/**
 * How much of each table of steel an eye can see (`T-M05-005`, §12, `STEEL_DRAW`): the true shape, a
 * plain box, or nothing; true shapes stop at the cap, the nearest tables first.
 */

const NONE = 0;
const BOX = 1;
const TRUE = 2;
/** A table never stands nearer than this to the eye, in metres: no width goes to the infinite. */
const NEAREST_M = 0.01;

export interface SteelEye {
  readonly at: Vector3;
  /** The view's height in CSS pixels, over the tangent of half its field. */
  readonly pxPerUnit: number;
}

/** Each table's look from this eye, with the cap of true triangles kept. */
export function rowLooksOf(
  middles: readonly Vector3[],
  triangles: readonly number[],
  eye: SteelEye,
): Uint8Array {
  const looks = new Uint8Array(middles.length);
  const near: { row: number; far: number }[] = [];
  middles.forEach((middle, row) => {
    const far = Math.max(middle.distanceTo(eye.at), NEAREST_M);
    const px = (STEEL_DRAW.barM * eye.pxPerUnit) / (2 * far);
    if (px >= STEEL_DRAW.trueFromPx) near.push({ row, far });
    looks[row] = px >= STEEL_DRAW.boxFromPx ? BOX : NONE;
  });
  near.sort((a, b) => a.far - b.far);
  let spent = 0;
  for (const { row } of near) {
    const own = triangles[row] ?? 0;
    if (spent + own > STEEL_DRAW.trueTriangles) break;
    spent += own;
    looks[row] = TRUE;
  }
  return looks;
}

/** A table drawn in its true shape. */
export const showsTrue = (looks: Uint8Array, row: number): boolean => looks[row] === TRUE;
/** A table drawn at all, true or as plain boxes. */
export const showsAny = (looks: Uint8Array, row: number): boolean => (looks[row] ?? NONE) !== NONE;

/** Two looks are the same: nothing to draw again. */
export function sameLooks(a: Uint8Array | null, b: Uint8Array): boolean {
  if (a === null || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
