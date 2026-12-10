import type { GroundPoint } from './ground';
import type { ObjectKind } from './site-objects';

/**
 * What a thing is, at a glance, in the top view (owner 2026-12-09): each family's edge has its own
 * colour, so trees, water, power, buildings and roof fixtures are told apart on the picture.
 */
export const OBJECT_FAMILIES = ['nature', 'water', 'power', 'building', 'fixture'] as const;
export type ObjectFamily = (typeof OBJECT_FAMILIES)[number];

/** Every kind's family: a new kind does not compile until it has one. */
export const OBJECT_KIND_FAMILY: Readonly<Record<ObjectKind, ObjectFamily>> = {
  water_tank: 'water',
  water_tank_stand: 'water',
  water_tank_rcc: 'water',
  solar_heater: 'fixture',
  ac_unit: 'fixture',
  hvac: 'fixture',
  dish: 'fixture',
  chimney: 'fixture',
  skylight: 'fixture',
  turbo_vent: 'fixture',
  vent_pipe: 'fixture',
  roof_hatch: 'fixture',
  mobile_tower: 'power',
  column_stub: 'fixture',
  lightning_arrester: 'power',
  old_panels: 'fixture',
  tin_shed: 'building',
  flag_pole: 'fixture',
  hoarding: 'fixture',
  railing: 'fixture',
  clothesline: 'fixture',
  roof_garden: 'nature',
  service_run: 'fixture',
  stair_room: 'building',
  lift_room: 'building',
  other_box: 'fixture',
  other_round: 'fixture',
  tree: 'nature',
  palm: 'nature',
  bush: 'nature',
  neighbour: 'building',
  electric_pole: 'power',
  street_light: 'power',
  temple: 'building',
  water_tower: 'water',
  boundary_wall: 'building',
  wind_turbine: 'power',
  transmission_tower: 'power',
  transformer: 'power',
  fence: 'building',
  farm_shed: 'building',
  well: 'water',
  borewell: 'water',
  pond: 'water',
  canal: 'water',
  site_road: 'fixture',
  rocks: 'nature',
  terrain_slope: 'nature',
};

/**
 * The kinds whose depth is the span of the wires they carry (a pole, a pylon): in the top view a
 * pole is its base, and its wires one line through the poles of its line (owner 2026-12-09: "only
 * single line").
 */
export const OBJECT_LINE_KINDS: ReadonlySet<ObjectKind> = new Set([
  'transmission_tower',
  'electric_pole',
]);

/** A thin pole's base in the top view, across, in metres, at the least: small, under its tag. */
export const OBJECT_POLE_BASE_M = 3;
/**
 * A thing's size in plan, where a press meets it and its gap is kept: a pole's base, for its depth
 * is its wires' span; every other thing its own width and depth.
 */
export function objectPlanSize(thing: {
  readonly kind: ObjectKind;
  readonly width: number;
  readonly depth: number;
}): { readonly width: number; readonly depth: number } {
  if (!OBJECT_LINE_KINDS.has(thing.kind)) return { width: thing.width, depth: thing.depth };
  // A pylon's base is its own width across; a thin pole's at least a small base.
  const base = Math.max(thing.width, OBJECT_POLE_BASE_M);
  return { width: base, depth: base };
}

/** A line runs on past its end poles this share of a span, as wires do. */
const LINE_RUN_ON = 0.25;
const HALF_TURN_DEG = 180;

/** What a pole's line is made of: where it stands, its kind, its turn and its span (its depth). */
export interface ObjectPole {
  readonly kind: ObjectKind;
  readonly at: GroundPoint;
  readonly turnDeg: number;
  readonly depth: number;
}

/** A pole stands on a line when it lies this share of a span or less off the line's axis. */
const ON_LINE_SHARE = 0.15;
/** A line's axis is tried from each pole to its nearest few neighbours only, so a crowd stays quick. */
const AXIS_TRIES = 4;

/**
 * The power lines through the poles, each a run of points on the ground: poles of one kind a span
 * or less apart AND near one straight axis stand on one line, in their order along it, so two rows
 * of poles on close streets stay two lines, never one wire zig-zagging between them. The line that
 * takes the most poles not yet on a line is drawn first; it may end on a pole an earlier line
 * passed, as a turn at a corner does, and runs on no further there. A pole on its own carries its
 * wires along its turn. Each line runs on past its other end poles a quarter of a span.
 */
export function objectLinesOf(poles: readonly ObjectPole[]): GroundPoint[][] {
  const all = poles.filter((pole) => OBJECT_LINE_KINDS.has(pole.kind));
  const near = new Map(
    all.map((a) => [
      a,
      all
        .filter((b) => a !== b && joins(a, b))
        .sort((b, c) => apart(a.at, b.at) - apart(a.at, c.at)),
    ]),
  );
  const left = new Set(all);
  const lines: GroundPoint[][] = [];
  while (left.size > 0) {
    let best: ObjectPole[] = [left.values().next().value as ObjectPole];
    let bestNew = 1;
    for (const a of left) {
      // Two poles on one spot give no axis; the second joins through the chain.
      const axes = (near.get(a) ?? []).filter((b) => apart(a.at, b.at) > 0).slice(0, AXIS_TRIES);
      for (const b of axes) {
        const group = gatherOnAxis(a, b, near, left);
        const fresh = group.filter((pole) => left.has(pole)).length;
        if (fresh > bestNew || (fresh === bestNew && group.length > best.length)) {
          best = group;
          bestNew = fresh;
        }
      }
    }
    lines.push(lineThrough(best, left));
    for (const pole of best) left.delete(pole);
  }
  return lines;
}

/** Two poles of one kind within the longer of their two spans. */
const joins = (a: ObjectPole, b: ObjectPole) =>
  a.kind === b.kind && apart(a.at, b.at) <= Math.max(a.depth, b.depth);

/**
 * The poles a span apart along the line through `a` and `b`, chained, that lie near its axis. A
 * pole already on a line may end it but is never chained on from, so a line takes back no stretch
 * of another.
 */
function gatherOnAxis(
  a: ObjectPole,
  b: ObjectPole,
  near: ReadonlyMap<ObjectPole, readonly ObjectPole[]>,
  left: ReadonlySet<ObjectPole>,
): ObjectPole[] {
  const far = apart(a.at, b.at);
  const dir = { east: (b.at.east - a.at.east) / far, north: (b.at.north - a.at.north) / far };
  const off = (p: ObjectPole) =>
    Math.abs((p.at.east - a.at.east) * dir.north - (p.at.north - a.at.north) * dir.east);
  const group = [a, b];
  const taken = new Set(group);
  for (let i = 0; i < group.length; i++) {
    const from = group[i] as ObjectPole;
    if (!left.has(from)) continue;
    for (const to of near.get(from) ?? []) {
      if (taken.has(to) || off(to) > ON_LINE_SHARE * Math.max(from.depth, to.depth)) continue;
      taken.add(to);
      group.push(to);
    }
  }
  return group;
}

const apart = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.east - b.east, a.north - b.north);

/**
 * One line through a group of poles: along its two farthest poles, or a lone pole's turn. An end
 * on a pole no longer `left` (an earlier line passed it) stops there, as a wire turning does.
 */
function lineThrough(group: readonly ObjectPole[], left: ReadonlySet<ObjectPole>): GroundPoint[] {
  const first = group[0] as ObjectPole;
  let ends: [ObjectPole, ObjectPole] = [first, first];
  for (const a of group) {
    for (const b of group) {
      if (apart(a.at, b.at) > apart(ends[0].at, ends[1].at)) ends = [a, b];
    }
  }
  const far = apart(ends[0].at, ends[1].at);
  const rad = (first.turnDeg * Math.PI) / HALF_TURN_DEG;
  const dir =
    far === 0
      ? { east: Math.sin(rad), north: Math.cos(rad) }
      : {
          east: (ends[1].at.east - ends[0].at.east) / far,
          north: (ends[1].at.north - ends[0].at.north) / far,
        };
  const along = (pole: ObjectPole) => pole.at.east * dir.east + pole.at.north * dir.north;
  const sorted = [...group].sort((a, b) => along(a) - along(b));
  const out = first.depth * (far === 0 ? 1 / 2 : LINE_RUN_ON);
  const start = sorted[0] as ObjectPole;
  const end = sorted[sorted.length - 1] as ObjectPole;
  const runOn = (pole: ObjectPole, sign: number): GroundPoint[] =>
    left.has(pole)
      ? [
          {
            east: pole.at.east + sign * dir.east * out,
            north: pole.at.north + sign * dir.north * out,
          },
        ]
      : [];
  return [...runOn(start, -1), ...sorted.map((pole) => pole.at), ...runOn(end, 1)];
}
