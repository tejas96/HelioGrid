import type { GroundPoint } from './ground';
import type { RoofScene } from './roof-scene';
import { pointInside } from './roof-shape';
import type { HeightGrid, SiteLineUp } from './site-data';
import { distanceToRing } from './site-grid';

/**
 * The height map cut out under the person's drawn roofs (`T-M05-002`, roof step S1): the one rule
 * the 3D shadows' caster and the shade model both cut by, so they see the same map. The model of
 * the drawn roofs stands in for what is cut.
 */

/** A drawn roof as the map is cut for it: its outline and its top. */
export interface RoofCut {
  readonly outline: readonly GroundPoint[];
  readonly topM: number;
}

/** Each drawn roof's cut: its outline and its top, in the design's order. */
export function roofCutsOf(
  roofs: readonly { readonly corners: readonly GroundPoint[] }[],
  levels: RoofScene['levels'],
): RoofCut[] {
  return roofs.map((roof, index) => ({ outline: roof.corners, topM: levels[index]?.topM ?? 0 }));
}

/**
 * The map's cells this near a drawn roof's outline are its own wall, a cell astride it or the
 * map's offset from the picture: left in, they throw jagged shade down the model's own walls.
 */
const CUT_MARGIN_M = 1;
/** A cell by the wall this much over the roof's top is a taller neighbour's wall: it stays. */
const TALLER_M = 0.5;
/** An outline of fewer corners holds no ground. */
const OUTLINE_MIN = 3;

/**
 * A height map read a cell `step` a side, standing where the person lined it up: cell (c, r)'s
 * corner at `east0 + c * step`, `north0 + r * step`; its height as the map reads it, not lifted.
 */
export interface PlacedCells {
  readonly cols: number;
  readonly rows: number;
  readonly step: number;
  readonly east0: number;
  readonly north0: number;
  readonly lift: number;
  heightAt(col: number, row: number): number;
}

/** The map read every `cellM` (its own cells at the least), where the line-up puts it. */
export function placedCellsOf(
  grid: HeightGrid,
  lineUp: SiteLineUp,
  cellM = grid.stepM,
): PlacedCells {
  const every = Math.max(1, Math.round(cellM / grid.stepM));
  return {
    cols: Math.floor(grid.cols / every),
    rows: Math.floor(grid.rows / every),
    step: grid.stepM * every,
    east0: grid.west + lineUp.east,
    north0: grid.south + lineUp.north,
    lift: lineUp.lift,
    heightAt: (c, r) => grid.heights[r * every * grid.cols + c * every] ?? Number.NaN,
  };
}

/** A drawn roof's box, grown by `marginM` each way. */
export function boxOf(outline: readonly GroundPoint[], marginM: number) {
  const easts = outline.map((p) => p.east);
  const norths = outline.map((p) => p.north);
  return {
    west: Math.min(...easts) - marginM,
    east: Math.max(...easts) + marginM,
    south: Math.min(...norths) - marginM,
    north: Math.max(...norths) + marginM,
  };
}

/** The highest the map reads inside an outline, lifted, where the line-up puts the map's points. */
function mapTopInside(cells: PlacedCells, outline: readonly GroundPoint[]): number {
  const { cols, rows, step, east0, north0, lift } = cells;
  const box = boxOf(outline, 0);
  const from = (metres: number, origin: number) => Math.floor((metres - origin) / step);
  let top = Number.NEGATIVE_INFINITY;
  const lastRow = Math.min(rows - 1, from(box.north, north0) + 1);
  const lastCol = Math.min(cols - 1, from(box.east, east0) + 1);
  for (let r = Math.max(0, from(box.south, north0)); r <= lastRow; r += 1) {
    for (let c = Math.max(0, from(box.west, east0)); c <= lastCol; c += 1) {
      const h = cells.heightAt(c, r);
      const at = { east: east0 + c * step, north: north0 + r * step };
      if (!Number.isNaN(h) && pointInside(at, outline)) top = Math.max(top, h + lift);
    }
  }
  return top;
}

/**
 * The cut of the map under the drawn roofs: whether a cell placed at `at`, standing `highM` (lifted),
 * is a drawn roof's own — inside it, or against its walls and no taller than the highest the map
 * reads inside the roof (a ridge or a parapet the model draws as well) by more than a taller
 * neighbour would. The model stands in for what is cut.
 */
export function mapCutOf(
  cuts: readonly RoofCut[],
  cells: PlacedCells,
): (at: GroundPoint, highM: number) => boolean {
  const cutters = cuts
    .filter((cut) => cut.outline.length >= OUTLINE_MIN)
    .map(({ outline, topM }) => {
      const box = boxOf(outline, CUT_MARGIN_M);
      const ownTopM = Math.max(topM, mapTopInside(cells, outline)) + TALLER_M;
      return (at: GroundPoint, highM: number) =>
        at.east >= box.west &&
        at.east <= box.east &&
        at.north >= box.south &&
        at.north <= box.north &&
        (pointInside(at, outline) ||
          (highM <= ownTopM && distanceToRing(at, outline) <= CUT_MARGIN_M));
    });
  return (at, highM) => cutters.some((cut) => cut(at, highM));
}
