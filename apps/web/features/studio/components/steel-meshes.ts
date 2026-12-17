import type { FloatList, SpotFamily, SteelPartsDrawn } from '@heliogrid/data/react';
import { MM_PER_M } from '@heliogrid/domain';
import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  Path,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import { sectionOutlineOf } from './steel-outline';

/**
 * The steel's shapes and where each one stands (`T-M05-005`): one unit bar for each section, its
 * true outline 1 m long, stretched to each bar's length by its own matrix; a plain box for the bars too
 * small to show their shape; one small shape for each kind of small part. A world point is east, north
 * and up from the pin; the scene's is east, up and south.
 */

/** A bolt's own size, and a clamp's, and any other small part's, in metres. */
const BOLT = { across: 0.012, long: 0.05 };
const CLAMP = { across: 0.04, high: 0.03, long: 0.04 };
const SMALL = 0.05;
/** A unit shape moved half its length so it starts at its own end or stands on its base. */
const HALF = 0.5;
/** Sides round a bolt. */
const BOLT_SIDES = 8;
/** Numbers to a point in a list; corners to a triangle. */
const XYZ = 3;
const CORNERS = 3;
/** Two ways this near together have no square between them. */
const PARALLEL = 1e-10;

/** A section's unit bar: its true outline in metres, 1 m long along +z. */
export function sectionBarOf(size: SteelPartsDrawn['sizes'][number]): BufferGeometry {
  const { outer, holes } = sectionOutlineOf(size);
  const shape = new Shape(outer.map(([x, y]) => new Vector2(x / MM_PER_M, y / MM_PER_M)));
  for (const hole of holes)
    shape.holes.push(new Path(hole.map(([x, y]) => new Vector2(x / MM_PER_M, y / MM_PER_M))));
  return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 1, steps: 1 });
}

/** A plain bar: a unit box, 1 m long along +z. */
export const plainBarOf = (): BufferGeometry => new BoxGeometry(1, 1, 1).translate(0, 0, HALF);

/** The small parts' shapes: a block or a plate stands on its base, a bolt along its own axis. */
export function spotShapesOf(): Readonly<Record<SpotFamily, BufferGeometry>> {
  const based = () => new BoxGeometry(1, 1, 1).translate(0, HALF, 0);
  return {
    block: based(),
    plate: based(),
    clamp: based(),
    bolt: new CylinderGeometry(HALF, HALF, 1, BOLT_SIDES),
    small: new BoxGeometry(1, 1, 1),
  };
}

/** The triangles one geometry draws. */
export const trianglesOf = (geometry: BufferGeometry): number =>
  (geometry.index?.count ?? geometry.getAttribute('position').count) / CORNERS;

const scene = (list: FloatList, i: number, out: Vector3): Vector3 =>
  out.set(list[XYZ * i] as number, list[XYZ * i + 2] as number, -(list[XYZ * i + 1] as number));

const from = new Vector3();
const to = new Vector3();
const up = new Vector3();
const side = new Vector3();
const way = new Vector3();

/** Unit `y` and `z` from two ways: `z` as given, `y` the up way made square to it; `x` across both. */
function basisOf(upWay: Vector3, along: Vector3): boolean {
  way.copy(along).normalize();
  up.copy(upWay).addScaledVector(way, -upWay.dot(way));
  if (up.lengthSq() < PARALLEL) up.set(0, 1, 0).addScaledVector(way, -way.y);
  if (up.lengthSq() < PARALLEL) up.set(1, 0, 0);
  up.normalize();
  side.crossVectors(up, way).normalize();
  return true;
}

/**
 * Bar `i`: its section across `x` (width) and `y` (height), its length along `z`. `widthM` and
 * `heightM` scale a plain box to the section's size; a true section keeps its own (1).
 */
export function barMatrixOf(
  parts: SteelPartsDrawn,
  i: number,
  widthM = 1,
  heightM = 1,
  out = new Matrix4(),
): Matrix4 {
  const { bars } = parts;
  scene(bars.from, i, from);
  scene(bars.to, i, to);
  const run = to.clone().sub(from);
  const long = run.length();
  basisOf(scene(bars.up, i, new Vector3()), run);
  return out
    .makeBasis(side.multiplyScalar(widthM), up.multiplyScalar(heightM), way.multiplyScalar(long))
    .setPosition(from);
}

/** Small part `i`, as its family draws it: a block's and a plate's size from the frame's foot. */
export function spotMatrixOf(
  parts: SteelPartsDrawn,
  i: number,
  family: SpotFamily,
  out = new Matrix4(),
): Matrix4 {
  const { spots } = parts;
  scene(spots.at, i, from);
  basisOf(scene(spots.up, i, new Vector3()), scene(spots.along, i, new Vector3()));
  const foot = parts.feet[spots.key[i] as number];
  const long = spots.long[i] as number;
  const [x, y, z] =
    family === 'block' && foot !== undefined
      ? [
          foot.sizeMm[1] / MM_PER_M,
          foot.sizeMm[2] / MM_PER_M,
          long > 0 ? long : foot.sizeMm[0] / MM_PER_M,
        ]
      : family === 'plate' && foot !== undefined
        ? [foot.plateMm[1] / MM_PER_M, foot.plateMm[2] / MM_PER_M, foot.plateMm[0] / MM_PER_M]
        : family === 'bolt'
          ? [BOLT.across, BOLT.long, BOLT.across]
          : family === 'clamp'
            ? [CLAMP.across, CLAMP.high, CLAMP.long]
            : [SMALL, SMALL, SMALL];
  return out
    .makeBasis(side.multiplyScalar(x), up.multiplyScalar(y), way.multiplyScalar(z))
    .setPosition(from);
}

/** Each table's middle in the scene, for its distance from the camera. */
export function rowMiddlesOf(parts: SteelPartsDrawn): Vector3[] {
  return parts.rows.map(({ bars }) => {
    const middle = new Vector3();
    const count = bars[1] - bars[0];
    for (let i = bars[0]; i < bars[1]; i++) middle.add(scene(parts.bars.from, i, from));
    return count > 0 ? middle.divideScalar(count) : middle;
  });
}
