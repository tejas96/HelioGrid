import {
  type GroundPoint,
  type ObjectSide,
  type ObjectSideLength,
  objectSideLengths,
  type RoofScene,
} from '@heliogrid/domain';
import type { ObjectShown } from './objects-screen-view';

/**
 * The lengths to the two nearest sides of the thing in hand (`T-M05-003`, frames 7, 10 and 22): the
 * copy that waits to be placed, the thing dragged or the thing picked. On a roof they run to its
 * walls' inner faces and its open edges; on the ground, to the houses' walls.
 */

/** A length as the scene draws it: on the plan, at the thing's foot. */
export interface ObjectLengthShown extends ObjectSideLength {
  readonly upM: number;
}

/** No length to draw: one list for every render. */
const NO_LENGTHS: readonly ObjectLengthShown[] = [];

/** The sides of a ring of corners. */
const ringSides = (corners: readonly GroundPoint[]): ObjectSide[] =>
  corners.map((from, i) => ({ from, to: corners[(i + 1) % corners.length] as GroundPoint }));

/**
 * What a thing on `roof` measures to: the roof's own edges and holes, and each of its walls' faces;
 * on the ground (`null`), every roof's outline.
 */
export function objectSidesOf(scene: RoofScene, roof: number | null): readonly ObjectSide[] {
  return scene.prisms.flatMap((prism) => {
    if (roof === null) return prism.part === 'body' ? ringSides(prism.outer) : [];
    if (prism.roof !== roof || (prism.part !== 'body' && prism.part !== 'parapet')) return [];
    return [prism.outer, ...prism.holes].flatMap(ringSides);
  });
}

/** The thing whose lengths show: the copy waiting to be placed, else the placed thing picked. */
const inHandOf = (shown: readonly ObjectShown[]): ObjectShown | undefined =>
  shown.find((thing) => thing.id === 'ghost') ??
  shown.find((thing) => thing.ring === 'picked' && !thing.id.startsWith('found:'));

export function objectLengthsOf(
  shown: readonly ObjectShown[],
  scene: RoofScene,
): readonly ObjectLengthShown[] {
  const thing = inHandOf(shown);
  // A neighbour's block stands on its own outline: it has no gap to measure.
  if (thing === undefined || thing.outline !== null) return NO_LENGTHS;
  const box = {
    at: thing.at,
    halfWidth: thing.width / 2,
    halfDepth: thing.depth / 2,
    turnDeg: thing.turnDeg,
  };
  return objectSideLengths(box, objectSidesOf(scene, thing.roof)).map((length) => ({
    ...length,
    upM: thing.footM,
  }));
}
