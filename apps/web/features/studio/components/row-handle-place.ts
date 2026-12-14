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

type Corner = readonly [number, number];

/** A mark's box as its corners, in turn. */
const cornersOf = ({ x, y, halfX, halfY }: MarkBox): readonly Corner[] => [
  [x - halfX, y - halfY],
  [x + halfX, y - halfY],
  [x + halfX, y + halfY],
  [x - halfX, y + halfY],
];

/** Whether a line along one side of `a` has all of `b` beyond it: then the two do not meet. */
const keptApart = (a: readonly Corner[], b: readonly Corner[]): boolean =>
  a.some(([x, y], i) => {
    const [nextX, nextY] = a[(i + 1) % a.length] as Corner;
    const out = (corners: readonly Corner[]) =>
      corners.map(([cx, cy]) => (cx - x) * (nextY - y) - (cy - y) * (nextX - x));
    const own = out(a);
    const other = out(b);
    return Math.min(...other) >= Math.max(...own) - 1 || Math.max(...other) <= Math.min(...own) + 1;
  });

/** A word's gap to its row, in CSS pixels. */
const WORD_OUT_PX = 4;

/**
 * Where a word about a row stands: past its end away from `from`, else past the other, over it or under
 * it, the first place on the screen where it covers no other row and no word placed before it, at any zoom
 * and however the map is turned. With no such place its sign alone stands on the row.
 */
export function besideRow(
  el: Object3D,
  {
    ring,
    from,
    others,
    words,
    word,
  }: {
    readonly ring: readonly ScenePoint[];
    readonly from: ScenePoint;
    /** Round every other row. */
    readonly others: readonly (readonly ScenePoint[])[];
    /** Where the words about other rows stand. */
    readonly words: readonly MarkBox[];
    /** The word's own size; `null` with no word, its sign alone. */
    readonly word: { readonly wide: number; readonly high: number } | null;
  },
  camera: Camera,
  size: Size,
): MarkBox & { readonly alone: boolean } {
  const seen = (points: readonly ScenePoint[]) =>
    points.map((point): Corner => {
      const { x, y } = onScreen(el, point, camera, size);
      return [x, y];
    });
  const at = seen(ring);
  const [xs, ys] = [at.map(([x]) => x), at.map(([, y]) => y)];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, foot] = [Math.min(...ys), Math.max(...ys)];
  const [x, y] = [(left + right) / 2, (top + foot) / 2];
  const alone = { x, y, halfX: 0, halfY: 0, alone: true };
  if (word === null) return alone;
  const half = { halfX: word.wide / 2, halfY: word.high / 2 };
  const [outX, outY] = [half.halfX + WORD_OUT_PX, half.halfY + WORD_OUT_PX];
  const start = { ...half, x: left - outX, y };
  const end = { ...half, x: right + outX, y };
  const places = [
    ...(x <= onScreen(el, from, camera, size).x ? [start, end] : [end, start]),
    { ...half, x, y: top - outY },
    { ...half, x, y: foot + outY },
  ];
  const taken = [...others.map(seen), ...words.map(cornersOf)];
  const free = places.find((place) => {
    if (place.x < half.halfX || place.x > size.width - half.halfX) return false;
    const box = cornersOf(place);
    return taken.every((ring) => keptApart(box, ring) || keptApart(ring, box));
  });
  return free === undefined ? alone : { ...free, alone: false };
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
