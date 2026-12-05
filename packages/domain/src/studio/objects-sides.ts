import type { GroundPoint } from './ground';

/**
 * A thing's lengths to the sides near it (`T-M05-003`, frames 7, 10 and 22): the clear gap from
 * its edge to the two nearest sides — a wall's face, a roof's edge, a house's wall from the
 * ground — each in its own direction, so the two fix the thing's place. A length typed moves the
 * thing until that gap is the length.
 */

/** A thing's box on the plan: its middle, its half sizes and its turn, clockwise from north. */
export interface ObjectBox {
  readonly at: GroundPoint;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly turnDeg: number;
}

/** A side a thing measures to, from one end to the other. */
export interface ObjectSide {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
}

/** A length from a thing to a side. */
export interface ObjectSideLength {
  /** The side measured to, by its place in the list of sides. */
  readonly side: number;
  /** The way from the thing to the side, one metre long. */
  readonly way: GroundPoint;
  /** Where the length starts, on the thing's edge, and ends, on the side. */
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  /** The clear gap; 0 where the thing touches or passes the side. */
  readonly metres: number;
}

/** The second length's way turns at least this far from the first's (cos 45°). */
const OTHER_WAY_COS = Math.SQRT1_2;
/** A side shorter than this is a point, not a side. */
const SIDE_MIN_M = 1e-6;
const DEGREES = 180;

/** The box's own axes on the plan: across (its width) and along (its depth). */
export function objectAxes(turnDeg: number): { across: GroundPoint; along: GroundPoint } {
  const rad = (-turnDeg * Math.PI) / DEGREES;
  return {
    across: { east: Math.cos(rad), north: Math.sin(rad) },
    along: { east: -Math.sin(rad), north: Math.cos(rad) },
  };
}

/** How far the box reaches from its middle the way `way` points. */
export function objectReach(box: ObjectBox, way: GroundPoint): number {
  const { across, along } = objectAxes(box.turnDeg);
  return (
    Math.abs(box.halfWidth * (way.east * across.east + way.north * across.north)) +
    Math.abs(box.halfDepth * (way.east * along.east + way.north * along.north))
  );
}

/** The point of a side nearest `p`. */
function nearestOn(side: ObjectSide, p: GroundPoint): GroundPoint {
  const de = side.to.east - side.from.east;
  const dn = side.to.north - side.from.north;
  const long = de * de + dn * dn;
  const t =
    long === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.east - side.from.east) * de + (p.north - side.from.north) * dn) / long),
        );
  return { east: side.from.east + t * de, north: side.from.north + t * dn };
}

/** The length from the box to one side; `null` where its middle lies on the side. */
function lengthTo(box: ObjectBox, side: ObjectSide, index: number): ObjectSideLength | null {
  if (Math.hypot(side.to.east - side.from.east, side.to.north - side.from.north) < SIDE_MIN_M) {
    return null;
  }
  const to = nearestOn(side, box.at);
  const far = Math.hypot(to.east - box.at.east, to.north - box.at.north);
  if (far < SIDE_MIN_M) return null;
  const way = { east: (to.east - box.at.east) / far, north: (to.north - box.at.north) / far };
  const reach = Math.min(objectReach(box, way), far);
  return {
    side: index,
    way,
    from: { east: box.at.east + way.east * reach, north: box.at.north + way.north * reach },
    to,
    metres: Math.max(0, far - objectReach(box, way)),
  };
}

/** The lengths to the two nearest sides, nearest first, each its own way; fewer with fewer sides. */
export function objectSideLengths(
  box: ObjectBox,
  sides: readonly ObjectSide[],
): readonly ObjectSideLength[] {
  const all = sides
    .map((side, i) => lengthTo(box, side, i))
    .filter((length): length is ObjectSideLength => length !== null)
    .sort((a, b) => a.metres - b.metres);
  const [first] = all;
  if (first === undefined) return [];
  const other = all.find(
    (length) =>
      Math.abs(length.way.east * first.way.east + length.way.north * first.way.north) <
      OTHER_WAY_COS,
  );
  return other === undefined ? [first] : [first, other];
}

/** Where the thing's middle goes so its gap along `length` is `metres`. */
export function objectGapSet(
  at: GroundPoint,
  length: Pick<ObjectSideLength, 'way' | 'metres'>,
  metres: number,
): GroundPoint {
  const by = length.metres - metres;
  return { east: at.east + length.way.east * by, north: at.north + length.way.north * by };
}
