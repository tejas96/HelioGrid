import { type Camera, type Object3D, Vector3 } from 'three';

/** Where a handle of the row in hand stands on the screen (`T-M05-004`, S23). */

const projected = new Vector3();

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
