import {
  atHorizon,
  dotOf,
  type GroundPoint,
  type ModelPoint,
  movedAlong,
  type RoofScene,
  type ScreenPoint,
  type SiteLineUp,
  type StudioDocument,
  sightAtHeight,
} from '@heliogrid/domain';
import { roofPointOn, type SiteGrids, scanPointAt } from '@heliogrid/domain/studio-kernel';
import { turned } from './objects-screen-of';
import type { ObjectShown } from './objects-screen-view';
import type { PanelRowShown } from './panel-row-shown';
import type { SteelPartsDrawn } from './steel-drawn';
import { steelBarsNear } from './steel-pick';
import type { PointedAt, PointingLine, SteelScreenOf } from './studio-pointing';

/**
 * What a person points at in 3D, as the camera turns round it and zooms to it: the nearest of the
 * roofs and their walls, the things, the panels or the steel, the scan while it shows, and the
 * ground. Found by maths, never by the meshes: the sky's dome and the marks are meshes too.
 */

/** What stands in the scene now. */
export interface PointedScene {
  readonly document: StudioDocument | null;
  readonly scene: RoofScene;
  readonly things: readonly ObjectShown[];
  readonly rows: readonly PanelRowShown[];
  /** The steel, while its step draws it: the panels are glass over it then, and a finger means the bar. */
  readonly steel: SteelPartsDrawn | null;
  /** The scan, while LiDAR shows it. */
  readonly scan: { readonly grids: SiteGrids; readonly lineUp: SiteLineUp } | null;
}

/** A direction this small along an axis runs beside it. */
const LEVEL = 1e-9;

const along = ({ from, way }: PointingLine, far: number): ModelPoint => movedAlong(from, way, far);

const farTo = ({ from }: PointingLine, to: ModelPoint): number =>
  Math.hypot(to.east - from.east, to.north - from.north, to.up - from.up);

/** The ground the line meets, `null` at the horizon and over it. */
function groundMet(line: PointingLine): ModelPoint | null {
  const at = sightAtHeight(line.from, line.way, 0);
  return at === null || atHorizon(line.from, at) ? null : at;
}

/**
 * How far along the line meets a thing's box, as it stands and turns; `null` when it misses, and from
 * inside the box: a camera among a tree's leaves points at what lies past them.
 */
function boxMet(line: PointingLine, thing: ObjectShown): number | null {
  const from = turned(
    line.from.east - thing.at.east,
    line.from.north - thing.at.north,
    -thing.turnDeg,
  );
  const way = turned(line.way.east, line.way.north, -thing.turnDeg);
  const spans = [
    [from.east, way.east, -thing.width / 2, thing.width / 2],
    [from.north, way.north, -thing.depth / 2, thing.depth / 2],
    [line.from.up, line.way.up, thing.footM, thing.footM + thing.height],
  ] as const;
  let [enter, leave] = [0, Number.POSITIVE_INFINITY];
  for (const [start, step, low, high] of spans) {
    if (Math.abs(step) < LEVEL) {
      if (start < low || start > high) return null;
      continue;
    }
    const [a, b] = [(low - start) / step, (high - start) / step];
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter > leave || enter === 0 ? null : enter;
}

function thingMet(line: PointingLine, thing: ObjectShown): PointedAt | null {
  const far = boxMet(line, thing);
  if (far === null) return null;
  const at = along(line, far);
  return { at, round: { ...at, east: thing.at.east, north: thing.at.north } };
}

/** Where the line meets a row's glass. */
function rowMet(line: PointingLine, { model, size }: PanelRowShown): ModelPoint | null {
  for (const panel of model.panels) {
    const side = model.sides[panel.side];
    const facing = side === undefined ? 0 : dotOf(line.way, side.normal);
    if (side === undefined || Math.abs(facing) < LEVEL) continue;
    const to = {
      east: panel.at.east - line.from.east,
      north: panel.at.north - line.from.north,
      up: panel.at.up - line.from.up,
    };
    const far = dotOf(to, side.normal) / facing;
    if (far < 0) continue;
    const off = {
      east: line.way.east * far - to.east,
      north: line.way.north * far - to.north,
      up: line.way.up * far - to.up,
    };
    const inside =
      Math.abs(dotOf(off, side.along)) <= size.alongM / 2 &&
      Math.abs(dotOf(off, side.up)) <= size.upM / 2;
    if (inside) return along(line, far);
  }
  return null;
}

const XYZ = 3;

/** The point of a bar the line passes nearest. */
function barMet(line: PointingLine, { bars }: SteelPartsDrawn, i: number): ModelPoint {
  const end = (list: SteelPartsDrawn['bars']['from']): ModelPoint => ({
    east: list[XYZ * i] as number,
    north: list[XYZ * i + 1] as number,
    up: list[XYZ * i + 2] as number,
  });
  const [a, b] = [end(bars.from), end(bars.to)];
  const bar = { east: b.east - a.east, north: b.north - a.north, up: b.up - a.up };
  const back = {
    east: a.east - line.from.east,
    north: a.north - line.from.north,
    up: a.up - line.from.up,
  };
  // The two lines' nearest points: the share along the bar, kept on the bar.
  const [long, across] = [dotOf(bar, bar), dotOf(bar, line.way)];
  const flat = long - across * across;
  const share = flat < LEVEL ? 0 : (across * dotOf(back, line.way) - dotOf(back, bar)) / flat;
  const on = Math.min(1, Math.max(0, share));
  return { east: a.east + bar.east * on, north: a.north + bar.north * on, up: a.up + bar.up * on };
}

const alone = (at: ModelPoint | null): PointedAt | null =>
  at === null ? null : { at, round: null };

/** The scan where the line meets it. */
function scanMetBy(line: PointingLine, scan: NonNullable<PointedScene['scan']>): ModelPoint | null {
  const sight = (up: number): GroundPoint | null => sightAtHeight(line.from, line.way, up);
  const met = scanPointAt(scan.grids, sight, scan.lineUp);
  return met === null ? null : { east: met.east, north: met.north, up: met.upM };
}

/** What the line meets first; `null` in the sky. `screenOf` and `on`: the press as the screen shows it. */
export function pointedAt(
  what: PointedScene,
  line: PointingLine,
  screenOf: SteelScreenOf,
  on: ScreenPoint,
): PointedAt | null {
  const { document, scene, things, rows, steel, scan } = what;
  const met = [
    alone(document === null ? null : roofPointOn(document, scene, line.from, along(line, 1))),
    alone(groundMet(line)),
    scan === null ? null : alone(scanMetBy(line, scan)),
    ...things.filter((thing) => thing.id !== 'ghost').map((thing) => thingMet(line, thing)),
    ...(steel === null
      ? rows.map((row) => alone(rowMet(line, row)))
      : steelBarsNear(steel, screenOf, on).map((bar) => alone(barMet(line, steel, bar)))),
  ];
  return met.reduce<PointedAt | null>(
    (best, each) =>
      each !== null && (best === null || farTo(line, each.at) < farTo(line, best.at)) ? each : best,
    null,
  );
}
