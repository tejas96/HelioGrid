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

/**
 * The power lines through the poles, each a run of points on the ground: poles of one kind a span
 * or less apart stand on one line, in their order along it; a pole on its own carries its wires
 * along its turn. Each line runs on past its end poles a quarter of a span.
 */
export function objectLinesOf(poles: readonly ObjectPole[]): GroundPoint[][] {
  const lines: GroundPoint[][] = [];
  const left = poles.filter((pole) => OBJECT_LINE_KINDS.has(pole.kind));
  while (left.length > 0) {
    const group = [left.shift() as ObjectPole];
    for (let i = 0; i < group.length; i++) {
      const from = group[i] as ObjectPole;
      for (let j = left.length - 1; j >= 0; j--) {
        const to = left[j] as ObjectPole;
        // Within the longer of the two spans: the same poles join whichever is met first.
        if (to.kind === from.kind && apart(from.at, to.at) <= Math.max(from.depth, to.depth)) {
          group.push(to);
          left.splice(j, 1);
        }
      }
    }
    lines.push(lineThrough(group));
  }
  return lines;
}

const apart = (a: GroundPoint, b: GroundPoint) => Math.hypot(a.east - b.east, a.north - b.north);

/** One line through a group of poles: along its two farthest poles, or a lone pole's turn. */
function lineThrough(group: readonly ObjectPole[]): GroundPoint[] {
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
  const start = (sorted[0] as ObjectPole).at;
  const end = (sorted[sorted.length - 1] as ObjectPole).at;
  return [
    { east: start.east - dir.east * out, north: start.north - dir.north * out },
    ...sorted.map((pole) => pole.at),
    { east: end.east + dir.east * out, north: end.north + dir.north * out },
  ];
}
