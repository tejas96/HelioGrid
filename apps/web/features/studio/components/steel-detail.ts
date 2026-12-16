import { STEEL_DRAW } from '@heliogrid/domain';
import { MathUtils, type PerspectiveCamera, type Vector3 } from 'three';

/**
 * How much of each table of steel an eye can see (`T-M05-005`, `STEEL_DRAW`): the true shape, a
 * plain box, or nothing. Every table in sight is a plain box first; the nearest then take their true
 * shape while the cap lasts. The cap counts everything drawn — true bars, their bolts and clamps, the
 * plain boxes and the feet — and is shared by the steel layers drawn at once (`share`). A plain box
 * far off is drawn wider than its bar, so it never thins below `boxLeastPx` on the screen.
 */

const NONE = 0;
const BOX = 1;
const TRUE = 2;
/** A table never stands nearer than this to the eye, in metres: no width goes to the infinite. */
const NEAREST_M = 0.01;
/**
 * A plain box's least width goes up in steps of a quarter of a doubling, so a camera moving a little
 * fills the meshes again only when a step changes; a box stands at most a fifth over its least.
 */
const WIDTH_STEPS = 4;
/** The field of view a camera has where it says none, in degrees. */
const FIELD_DEG = 50;

export interface SteelEye {
  readonly at: Vector3;
  /** The view's height in CSS pixels, over the tangent of half its field. */
  readonly pxPerUnit: number;
}

/** What each table costs in triangles: in its true shape with its small parts, and as plain boxes with its feet. */
export interface RowCost {
  readonly true: readonly number[];
  readonly box: readonly number[];
}

/** Each table's look from this eye, and how wide its plain boxes stand at least. */
export interface RowLooks {
  /** Nothing, plain boxes or the true shape, for each table. */
  readonly look: Uint8Array;
  /** The least width and height of each table's plain boxes, in metres; 0 where they keep their own. */
  readonly leastM: Float32Array;
}

/** A width rounded up to its step. */
const stepped = (m: number): number => 2 ** (Math.ceil(Math.log2(m) * WIDTH_STEPS) / WIDTH_STEPS);

/** The eye a camera is, on a view `heightPx` tall. */
export function steelEyeOf(camera: PerspectiveCamera, heightPx: number): SteelEye {
  const field = MathUtils.degToRad((camera.fov ?? FIELD_DEG) / 2);
  return { at: camera.position, pxPerUnit: heightPx / Math.tan(field) };
}

/**
 * The least width and height a plain box of a table `far` metres off is drawn at, so it never thins
 * below `boxLeastPx` on the screen. What lights a bar in blue stands round this too, or it sinks inside.
 */
export const boxLeastMOf = (far: number, eye: SteelEye): number =>
  stepped((2 * Math.max(far, NEAREST_M) * STEEL_DRAW.boxLeastPx) / eye.pxPerUnit);

/** Each table's look from this eye, inside this layer's share of the cap. */
export function rowLooksOf(
  middles: readonly Vector3[],
  cost: RowCost,
  eye: SteelEye,
  share = 1,
): RowLooks {
  const cap = STEEL_DRAW.trueTriangles * share;
  const look = new Uint8Array(middles.length);
  const leastM = new Float32Array(middles.length);
  const seen: { row: number; far: number; near: boolean }[] = [];
  middles.forEach((middle, row) => {
    const far = Math.max(middle.distanceTo(eye.at), NEAREST_M);
    const px = (STEEL_DRAW.barM * eye.pxPerUnit) / (2 * far);
    if (px >= STEEL_DRAW.boxFromPx) seen.push({ row, far, near: px >= STEEL_DRAW.trueFromPx });
  });
  seen.sort((a, b) => a.far - b.far);
  // Plain boxes for every table in sight, the farthest left out past the cap.
  let spent = 0;
  for (const { row, far } of seen) {
    const own = cost.box[row] ?? 0;
    if (spent + own > cap) break;
    spent += own;
    look[row] = BOX;
    leastM[row] = boxLeastMOf(far, eye);
  }
  // The nearest take their true shape for what it costs over their boxes.
  for (const { row, near } of seen) {
    if (!near || look[row] !== BOX) break;
    const more = (cost.true[row] ?? 0) - (cost.box[row] ?? 0);
    if (spent + more > cap) break;
    spent += more;
    look[row] = TRUE;
    leastM[row] = 0;
  }
  return { look, leastM };
}

/** A table drawn in its true shape. */
export const showsTrue = (looks: RowLooks, row: number): boolean => looks.look[row] === TRUE;
/** A table drawn at all, true or as plain boxes. */
export const showsAny = (looks: RowLooks, row: number): boolean =>
  (looks.look[row] ?? NONE) !== NONE;

function sameList(a: Uint8Array | Float32Array, b: Uint8Array | Float32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Two looks are the same, widths and all: nothing to draw again. */
export const sameLooks = (a: RowLooks | null, b: RowLooks): boolean =>
  a !== null && sameList(a.look, b.look) && sameList(a.leastM, b.leastM);
