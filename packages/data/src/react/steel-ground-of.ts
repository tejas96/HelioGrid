import type {
  GroundPoint,
  RoofFacts,
  SteelWalkFloor,
  StudioDocument,
  StudioSteel,
} from '@heliogrid/domain';
import {
  barCodeOf,
  floorAt,
  type P2,
  pointOf,
  roofSceneOf,
  roofsWorked,
  type SteelCorner,
  type SteelMade,
  type SteelRoofSite,
  type SteelRowAsk,
  type SteelSite,
  steelAsksOf,
  steelCornersOf,
  steelSiteOf,
} from '@heliogrid/domain/studio-kernel';
import type { SteelCamera, SteelPlanSize, SteelPlanView, SteelPoint } from './steel-views-view';

/**
 * The steel on its roofs, as the leg plan and the walk read it (`T-M05-005`): each table's tape corner
 * and the distances of its legs from it (`steelCornersOf`), the floor under each point, and the floors
 * a person may walk on inside their walls. Worked on the page only while one of those views stands.
 */

/** The tape lengths along a wall stand off the roof, one under the other, this far apart. */
const ALONG_OFF_M = 0.45;
const ALONG_STEP_M = 0.35;
/** Two lengths nearer than this read as one. */
const SAME_M = 0.005;
/** A person keeps this far from a wall's inner face as they walk. */
const BODY_M = 0.3;
/** The walk first looks this far along the rows. */
const LOOK_AHEAD_M = 4;

/** The roof sites, the tables and their corners of a design's steel, as the maker made it. */
export interface SteelGround {
  readonly site: SteelSite;
  readonly asks: readonly SteelRowAsk[];
  readonly corners: readonly SteelCorner[];
  /** The tables with legs that no corner of two walls reaches. */
  readonly none: readonly number[];
}

export function steelGroundOf(input: {
  readonly document: StudioDocument;
  readonly facts: RoofFacts;
  readonly latitude: number;
  readonly steel: StudioSteel;
  readonly made: SteelMade;
}): SteelGround {
  const { document, facts, steel, made } = input;
  const scene = roofSceneOf(document, facts, roofsWorked(document, facts, input.latitude));
  const site = steelSiteOf(document, facts, steel);
  const asks = steelAsksOf(document, scene, steel);
  const { corners, none } = steelCornersOf(made, site, asks);
  return { site, asks, corners, none };
}

const askOf = (ground: SteelGround, row: number) => ground.asks.find((ask) => ask.index === row);

/** The floor's height under a point of a table's roof; the table's own corner where it has none. */
function floorUpOf(ground: SteelGround, row: number, at: P2): number {
  const ask = askOf(ground, row);
  const deck = ask?.sides[0]?.table.deck;
  if (ask === undefined || deck === undefined) return 0;
  return floorAt(ground.site.roofs[ask.roof], deck, at[0], at[1]);
}

const pointOn = (ground: SteelGround, row: number, at: P2): SteelPoint => ({
  east: at[0],
  north: at[1],
  upM: floorUpOf(ground, row, at),
});
const plus = (a: P2, way: P2, k: number): P2 => [a[0] + way[0] * k, a[1] + way[1] * k];

/** A leg's foot, where the maker stood it: a leg's first point. */
function footOf(made: SteelMade, bar: number): P2 {
  const [east, north] = pointOf(made.bars.from, bar);
  return [east, north];
}

/**
 * The tape lengths of one cornered table: along the wall, in from it, on past its end, a diagonal. The
 * figures are the corner's own (`steelCornersOf`); each line ends on the leg's true foot.
 */
function sizesOf(ground: SteelGround, made: SteelMade, corner: SteelCorner): SteelPlanSize[] {
  const { at, alongWay, inWay, row, legs } = corner;
  const on = (p: P2) => pointOn(ground, row, p);
  const sizes: SteelPlanSize[] = [];
  const alongs: number[] = [];
  const ins: number[] = [];
  for (const leg of legs) {
    const foot = footOf(made, leg.bar);
    if (leg.from !== undefined) {
      const from = legs.find((other) => other.n === leg.from?.n);
      if (from === undefined) continue;
      const start = footOf(made, from.bar);
      const b = on(plus(start, alongWay, leg.from.more));
      sizes.push({ a: on(start), b, metres: leg.from.more, kind: 'on', leg: leg.n, from: from.n });
      continue;
    }
    if (!alongs.some((m) => Math.abs(m - leg.along) < SAME_M)) {
      // Each length along the wall stands a step further off it, so none covers another.
      const off = -(ALONG_OFF_M + ALONG_STEP_M * alongs.length);
      alongs.push(leg.along);
      const a = on(plus(at, inWay, off));
      const b = on(plus(plus(at, alongWay, leg.along), inWay, off));
      sizes.push({ a, b, metres: leg.along, kind: 'along', leg: leg.n });
    }
    if (!ins.some((m) => Math.abs(m - leg.in) < SAME_M)) {
      ins.push(leg.in);
      const wall = on(plus(at, alongWay, leg.along));
      sizes.push({ a: wall, b: on(foot), metres: leg.in, kind: 'in', leg: leg.n });
    }
  }
  const square = corner.square;
  const p = legs.find((leg) => leg.n === square?.a);
  const q = legs.find((leg) => leg.n === square?.b);
  if (square !== null && p !== undefined && q !== undefined) {
    const [a, b] = [on(footOf(made, p.bar)), on(footOf(made, q.bar))];
    sizes.push({ a, b, metres: square.m, kind: 'diagonal', leg: q.n, from: p.n });
  }
  return sizes;
}

/** The tables a person steps through on the plan: the cornered ones by letter, then those that ask taps. */
export const planRowsOf = (ground: SteelGround): readonly number[] => [
  ...ground.corners.map((corner) => corner.row),
  ...ground.none,
];

/** The leg plan of one table, and the camera straight down on it. */
export function steelPlanOf(
  ground: SteelGround,
  made: SteelMade,
  at: number,
  tapped: GroundPoint | null,
): { readonly plan: SteelPlanView; readonly camera: SteelCamera } | null {
  const rows = planRowsOf(ground);
  const row = rows[at];
  if (row === undefined) return null;
  const corner = ground.corners.find((each) => each.row === row) ?? null;
  const base = { row, at, of: rows.length, tapped };
  if (corner === null) {
    const feet = legFeetOf(made, row);
    const camera = downOn(feet, [1, 0], (p) => pointOn(ground, row, p));
    const legs = feet.map((p, i) => ({ n: i + 1, at: pointOn(ground, row, p) }));
    const plan = { ...base, corner: null, sizes: [], legs, start: null, taps: true };
    return camera === null ? null : { plan, camera };
  }
  const legs = corner.legs.map((leg) => ({
    n: leg.n,
    at: pointOn(ground, row, footOf(made, leg.bar)),
  }));
  const startLeg =
    corner.start === null ? undefined : corner.legs.find((leg) => leg.bar === corner.start?.bar);
  const start =
    startLeg === undefined
      ? null
      : {
          n: startLeg.n,
          at: pointOn(ground, row, footOf(made, startLeg.bar)),
          mm: corner.start?.blockMm ?? null,
        };
  const feet = corner.legs.map((leg) => footOf(made, leg.bar));
  const camera = downOn([...feet, corner.at], corner.alongWay, (p) => pointOn(ground, row, p));
  if (camera === null) return null;
  const plan: SteelPlanView = {
    ...base,
    corner: { letter: corner.letter, at: pointOn(ground, row, corner.at) },
    sizes: sizesOf(ground, made, corner),
    legs,
    start,
    taps: false,
  };
  return { plan, camera };
}

const LEG = barCodeOf('leg');

/** The feet of a table's legs, from the maker's bars: a leg's first point is its foot. */
function legFeetOf(made: SteelMade, row: number): P2[] {
  const table = made.rows.find((each) => each.index === row);
  if (table === undefined) return [];
  const feet: P2[] = [];
  for (let i = table.bars[0]; i < table.bars[1]; i++) {
    if (made.bars.kind[i] !== LEG) continue;
    const [east, north] = pointOf(made.bars.from, i);
    feet.push([east, north]);
  }
  return feet;
}

/** The camera straight down on points, the way along them across the screen. */
function downOn(points: readonly P2[], way: P2, at: (p: P2) => SteelPoint): SteelCamera | null {
  if (points.length === 0) return null;
  const across: P2 = [-way[1], way[0]];
  const alongs = points.map((p) => p[0] * way[0] + p[1] * way[1]);
  const acrosses = points.map((p) => p[0] * across[0] + p[1] * across[1]);
  const [a0, a1] = [Math.min(...alongs), Math.max(...alongs)];
  const [c0, c1] = [Math.min(...acrosses), Math.max(...acrosses)];
  const [ma, mc] = [(a0 + a1) / 2, (c0 + c1) / 2];
  const middle: P2 = [way[0] * ma + across[0] * mc, way[1] * ma + across[1] * mc];
  return {
    kind: 'down',
    middle: at(middle),
    alongM: a1 - a0,
    acrossM: c1 - c0,
    turn: Math.atan2(way[1], way[0]),
  };
}

/** The floors a person may walk on: each roof with steel, inside its walls, at its floor's height. */
export function walkFloorsOf(ground: SteelGround): SteelWalkFloor[] {
  const seen = new Set<number>();
  const floors: SteelWalkFloor[] = [];
  for (const ask of ground.asks) {
    const roof: SteelRoofSite | undefined = ground.site.roofs[ask.roof];
    const deck = ask.sides[0]?.table.deck;
    if (roof === undefined || deck === undefined || seen.has(ask.roof)) continue;
    seen.add(ask.roof);
    const n = roof.ring.length;
    const middle: P2 = [
      roof.ring.reduce((sum, p) => sum + p[0], 0) / Math.max(1, n),
      roof.ring.reduce((sum, p) => sum + p[1], 0) / Math.max(1, n),
    ];
    floors.push({
      ring: roof.ring.map(([east, north]) => ({ east, north })),
      inM: roof.ring.map((_, side) => (roof.sideIn[side] ?? 0) + BODY_M),
      upM: floorAt(roof, deck, middle[0], middle[1]),
    });
  }
  return floors;
}

/** The table the walk starts under, and where the eye stands under it. */
export interface SteelWalkStart {
  readonly row: number;
  /** Its panel rows, the lead first. */
  readonly rows: readonly string[];
  readonly freeM: number;
  readonly walkUnder: boolean;
  readonly camera: Extract<SteelCamera, { kind: 'walk' }>;
}

/**
 * Where the walk starts: under the walk-under table with the least free height, else under the table
 * with the most; the eye `eyeM` over the floor at the table's middle, looking along its rows.
 */
export function steelWalkStartOf(
  ground: SteelGround,
  made: SteelMade,
  walkUnder: (rows: readonly string[]) => boolean,
  eyeM: number,
): SteelWalkStart | null {
  const tables = made.rows.filter((row) => row.legs > 0 && row.lowestM !== null);
  const under = tables.filter((row) => walkUnder(row.rows));
  const free = (row: (typeof tables)[number]) => row.lowestM ?? 0;
  const pick = (under.length > 0 ? under : tables).reduce<(typeof tables)[number] | null>(
    (best, row) =>
      best === null || (under.length > 0 ? free(row) < free(best) : free(row) > free(best))
        ? row
        : best,
    null,
  );
  const feet = pick === null ? [] : legFeetOf(made, pick.index);
  const ask = pick === null ? undefined : askOf(ground, pick.index);
  const a = ask?.sides[0]?.table.a;
  if (pick === null || feet.length === 0 || a === undefined) return null;
  const middle: P2 = [
    feet.reduce((sum, p) => sum + p[0], 0) / feet.length,
    feet.reduce((sum, p) => sum + p[1], 0) / feet.length,
  ];
  const long = Math.hypot(a[0], a[1]) || 1;
  const way: P2 = [a[0] / long, a[1] / long];
  const floor = pointOn(ground, pick.index, middle);
  const raised = (p: SteelPoint, by: number): SteelPoint => ({ ...p, upM: p.upM + by });
  const ahead = pointOn(ground, pick.index, plus(middle, way, LOOK_AHEAD_M));
  return {
    row: pick.index,
    rows: pick.rows,
    freeM: free(pick),
    walkUnder: under.length > 0,
    camera: {
      kind: 'walk',
      eye: raised(floor, eyeM),
      eyeM,
      look: raised(ahead, eyeM),
      floors: walkFloorsOf(ground),
      free: { a: floor, b: raised(floor, free(pick)), metres: free(pick) },
    },
  };
}
