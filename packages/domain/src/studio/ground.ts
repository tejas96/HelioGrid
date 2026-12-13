import type { Coordinate } from '../format/areas';

/**
 * The site's ground: metres east and north of the pin. A roof, a picture and every part of a design
 * are stored in it, so a picture fetched again lands where the last one lay and the roof keeps its
 * place. Flat over a site: across 500 m the earth's curve moves a point by under a millimetre.
 */
export interface GroundPoint {
  readonly east: number;
  readonly north: number;
}

/** A box of the site's ground, in metres east and north of the pin. */
export interface GroundBox {
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

/** The box round a ring of ground points, `marginM` wider on every side. */
export function ringBox(ring: readonly GroundPoint[], marginM = 0): GroundBox {
  const easts = ring.map((p) => p.east);
  const norths = ring.map((p) => p.north);
  return {
    west: Math.min(...easts) - marginM,
    east: Math.max(...easts) + marginM,
    south: Math.min(...norths) - marginM,
    north: Math.max(...norths) + marginM,
  };
}

/** Whether `outer` holds `inner`, give or take `slack` metres on each side. */
export function boxHolds(outer: GroundBox, inner: GroundBox, slack = 0): boolean {
  return (
    outer.west <= inner.west + slack &&
    outer.east >= inner.east - slack &&
    outer.south <= inner.south + slack &&
    outer.north >= inner.north - slack
  );
}

/** The box two boxes share; `null` where they do not meet. */
export function boxShared(a: GroundBox, b: GroundBox): GroundBox | null {
  const box = {
    west: Math.max(a.west, b.west),
    east: Math.min(a.east, b.east),
    south: Math.max(a.south, b.south),
    north: Math.min(a.north, b.north),
  };
  return box.west < box.east && box.south < box.north ? box : null;
}

/** WGS 84's equator radius, the one Web Mercator tiles are cut by. */
const EARTH_RADIUS_M = 6_378_137;
const RADIANS = Math.PI / 180;

/** Where a point on the globe lies on the ground of a site pinned at `origin`. */
export function groundOf(origin: Coordinate, point: Coordinate): GroundPoint {
  return {
    east:
      (point.longitude - origin.longitude) *
      RADIANS *
      EARTH_RADIUS_M *
      Math.cos(origin.latitude * RADIANS),
    north: (point.latitude - origin.latitude) * RADIANS * EARTH_RADIUS_M,
  };
}

/** The point on the globe a spot of the ground of a site pinned at `origin` stands on. */
export function coordinateOf(origin: Coordinate, ground: GroundPoint): Coordinate {
  return {
    latitude: origin.latitude + ground.north / EARTH_RADIUS_M / RADIANS,
    longitude:
      origin.longitude +
      ground.east / (EARTH_RADIUS_M * Math.cos(origin.latitude * RADIANS)) / RADIANS,
  };
}

/** The mean of a set of points. */
export function meanOf(points: readonly GroundPoint[]): GroundPoint {
  return {
    east: points.reduce((sum, c) => sum + c.east, 0) / points.length,
    north: points.reduce((sum, c) => sum + c.north, 0) / points.length,
  };
}

/** An arrow's way on the ground, turned by the view: `turn` radians from north up. */
export function groundWayOf(screenEast: number, screenNorth: number, turn: number): GroundPoint {
  return {
    east: screenEast * Math.cos(turn) - screenNorth * Math.sin(turn),
    north: screenEast * Math.sin(turn) + screenNorth * Math.cos(turn),
  };
}

/** A stored point is kept to the centimetre (E032): the stored design stays small at the cap. */
const CM = 100;
export const toCentimetre = (point: GroundPoint): GroundPoint => ({
  east: Math.round(point.east * CM) / CM,
  north: Math.round(point.north * CM) / CM,
});

/**
 * How far from the pin a point may lie, in metres east or north: far past any picture (about
 * 460 m across), near enough that the ground stays flat.
 */
export const GROUND_REACH_M = 2_000;

const held = (metres: number) => Math.min(GROUND_REACH_M, Math.max(-GROUND_REACH_M, metres));

/**
 * Where a thing on a roof is kept by the save: to the centimetre, and held at the reach's end where
 * one left off its roof was carried past it. The save refuses a point past the reach, and a refused
 * save stops every save after it.
 */
export const savedPoint = (point: GroundPoint): GroundPoint =>
  toCentimetre({ east: held(point.east), north: held(point.north) });
