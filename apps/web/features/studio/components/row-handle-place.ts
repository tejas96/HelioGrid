import { type Camera, type Object3D, Vector3 } from 'three';

/** Where a handle of the row in hand stands on the screen (`T-M05-004`, S23). */

const projected = new Vector3();

/** A box of the screen a mark of the map keeps clear of, by its middle and its half sides. */
export interface MarkBox {
  readonly x: number;
  readonly y: number;
  readonly halfX: number;
  readonly halfY: number;
}

type ScenePoint = readonly [number, number, number];
interface Size {
  readonly width: number;
  readonly height: number;
}

/** Where a point of the handle's own group falls on the screen, in the canvas's pixels. */
function onScreen(el: Object3D, point: ScenePoint, camera: Camera, size: Size) {
  projected.set(...point);
  if (el.parent !== null) projected.applyMatrix4(el.parent.matrixWorld);
  projected.project(camera);
  return {
    x: (projected.x + 1) * (size.width / 2),
    y: (1 - projected.y) * (size.height / 2),
  };
}

/** This much room a word beside a row needs, in CSS pixels; with less, it takes the row's other side. */
const WORD_PX = 120;

/**
 * The end of a row a word about it stands at, on the side away from `from`: it never covers the row, at
 * any zoom and however the map is turned.
 */
export function besideRow(
  el: Object3D,
  { ring, from }: { readonly ring: readonly ScenePoint[]; readonly from: ScenePoint },
  camera: Camera,
  size: Size,
): { readonly x: number; readonly y: number; readonly side: 'start' | 'end' } {
  const at = ring.map((point) => onScreen(el, point, camera, size));
  const [xs, ys] = [at.map(({ x }) => x), at.map(({ y }) => y)];
  const [first, last] = [Math.min(...xs), Math.max(...xs)];
  const y = (Math.min(...ys) + Math.max(...ys)) / 2;
  const away = (first + last) / 2 <= onScreen(el, from, camera, size).x;
  const start = away ? first > WORD_PX : size.width - last < WORD_PX;
  return { x: start ? first : last, y, side: start ? 'start' : 'end' };
}

/**
 * A handle out from the row's edge: where it stands on the ground, or this many pixels out, the
 * larger — so a finger on it never covers the row at any zoom — and the way out, in radians from the
 * screen's right, clockwise.
 */
export function handleOut(
  el: Object3D,
  [edge, stand]: readonly [ScenePoint, ScenePoint],
  camera: Camera,
  size: Size,
  leastPx: number,
  /** What stands there is wider than it is high: this much further out where the way is sideways. */
  widePx = 0,
): { readonly x: number; readonly y: number; readonly way: number } {
  const from = onScreen(el, edge, camera, size);
  const to = onScreen(el, stand, camera, size);
  const way = Math.atan2(to.y - from.y, to.x - from.x);
  const least = leastPx + widePx * Math.abs(Math.cos(way));
  const out = Math.max(least, Math.hypot(to.x - from.x, to.y - from.y));
  return { x: from.x + out * Math.cos(way), y: from.y + out * Math.sin(way), way };
}
