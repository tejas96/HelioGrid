import type { GroundPoint } from './ground';
import { pointInside } from './roof-shape';
import type { HeightGrid, SiteBuilding } from './site-data';
import { cellMiddle, distanceToRing, percentile, ringBox } from './site-grid';
import { heightLevelsOf } from './site-roof-fit';

/**
 * The height map made into clean blocks for the 3D view's shadows (`T-M05-002`, I4). The site
 * data's buildings carry an outline and a ground but no height where Google gave the map, and one
 * outline often holds two buildings, so each outline's cells are read into their flat levels — a
 * tower and its annex — and every cell stands at its level's middle: flat tops, and upright walls
 * where the scene stands each building's cell as a column. The map's soft slope down a building's
 * wall is laid on its ground. What is no building — a tree, a tank on the ground — keeps the height
 * the map reads, as it shades a roof too, and the scene drapes it smooth as before. The shade model
 * reads the map itself, never these.
 */

/** A building's cell under this above its ground is its yard, never a level of it. */
const YARD_M = 1;
/** The map slopes down a wall over this far past the outline: those cells are no caster. */
const WALL_M = 1;
/** A cell by the wall this much over the building's top is a taller neighbour or a tree: it stays. */
const TALLER_M = 0.5;
/** An outline of fewer corners holds no ground. */
const OUTLINE_MIN = 3;

/** The level a height belongs to: the one whose range holds it, else the nearest. */
function levelOf(
  levels: readonly { readonly low: number; readonly high: number; readonly topM: number }[],
  height: number,
): number {
  let best = Number.NaN;
  let away = Number.POSITIVE_INFINITY;
  for (const level of levels) {
    const off = height < level.low ? level.low - height : Math.max(0, height - level.high);
    if (off < away) {
      away = off;
      best = level.topM;
    }
  }
  return best;
}

/** The map made clean: its heights, which cells a building's level holds, and the ground under it. */
export interface CleanHeights {
  /** The grid with each building's cells at their level's middle, its wall's slope on its ground. */
  readonly grid: HeightGrid;
  /** 1 for a cell a building's level holds — it stands as a block — else 0. */
  readonly built: Uint8Array;
  /** The ground the site stands on, a coarse grid: read with `groundHeightAt`. */
  readonly ground: HeightGrid;
}

/** The ground is read a square this size a side: wider than a house, so some of it is always open. */
const GROUND_TILE_M = 16;
/** The share up a square's open cells its ground is read at: low, as trees and cars stand on it. */
const GROUND_SHARE = 0.1;

/**
 * The ground the map's open cells stand on: each square of the site the low share of its cells no
 * building holds; a square with none, the mean of the squares that have. On a hill the ground of
 * one end is never the ground of the other.
 */
function groundOf(grid: HeightGrid, heights: Float32Array, built: Uint8Array): HeightGrid {
  const per = Math.max(1, Math.round(GROUND_TILE_M / grid.stepM));
  const cols = Math.max(1, Math.ceil(grid.cols / per));
  const rows = Math.max(1, Math.ceil(grid.rows / per));
  const tiles = new Float32Array(cols * rows);
  const lows: number[] = [];
  for (let i = 0; i < tiles.length; i += 1) {
    const open = openIn(grid, heights, built, (i % cols) * per, Math.floor(i / cols) * per, per);
    tiles[i] = open.length === 0 ? Number.NaN : percentile(open, GROUND_SHARE);
    if (open.length > 0) lows.push(tiles[i] as number);
  }
  const mean = lows.length === 0 ? 0 : lows.reduce((sum, low) => sum + low, 0) / lows.length;
  for (let i = 0; i < tiles.length; i += 1) if (Number.isNaN(tiles[i] as number)) tiles[i] = mean;
  return {
    west: grid.west,
    south: grid.south,
    stepM: per * grid.stepM,
    cols,
    rows,
    heights: tiles,
  };
}

/** The heights of a square's cells that no building holds: `per` cells a side from `col, row`. */
function openIn(
  grid: HeightGrid,
  heights: Float32Array,
  built: Uint8Array,
  col: number,
  row: number,
  per: number,
): number[] {
  const open: number[] = [];
  for (let r = row; r < Math.min(grid.rows, row + per); r += 1) {
    for (let c = col; c < Math.min(grid.cols, col + per); c += 1) {
      const i = r * grid.cols + c;
      const height = heights[i] as number;
      if (built[i] === 0 && !Number.isNaN(height)) open.push(height);
    }
  }
  return open;
}

/** The ground at a point of the site: between the four squares' middles nearest it, smoothly. */
export function groundHeightAt(ground: HeightGrid, point: GroundPoint): number {
  const { cols, rows, stepM, heights } = ground;
  const x = Math.min(cols - 1, Math.max(0, (point.east - ground.west) / stepM - 0.5));
  const y = Math.min(rows - 1, Math.max(0, (point.north - ground.south) / stepM - 0.5));
  const c = Math.min(cols - 1, Math.floor(x));
  const r = Math.min(rows - 1, Math.floor(y));
  const c1 = Math.min(cols - 1, c + 1);
  const r1 = Math.min(rows - 1, r + 1);
  const tx = x - c;
  const ty = y - r;
  const at = (col: number, row: number) => heights[row * cols + col] as number;
  const south = at(c, r) * (1 - tx) + at(c1, r) * tx;
  const north = at(c, r1) * (1 - tx) + at(c1, r1) * tx;
  return south * (1 - ty) + north * ty;
}

/**
 * The grid with every building's cells at their level's middle and its wall's slope on its ground,
 * in the grid's own frame — moved with the map by the line-up as the map is — the cells a building
 * holds, and the ground the site stands on. The same grid when no building lies on it.
 */
export function cleanHeightsOf(grid: HeightGrid, buildings: readonly SiteBuilding[]): CleanHeights {
  let heights: Float32Array | null = null;
  // The cells a building's level holds: never another building's wall.
  const built = new Uint8Array(grid.cols * grid.rows);
  for (const building of buildings) {
    const { inside, beside } = cellsAt(grid, building);
    const high = inside.filter((i) => (grid.heights[i] as number) - building.groundM >= YARD_M);
    const levels = heightLevelsOf(high.map((i) => grid.heights[i] as number));
    if (levels.length === 0) continue;
    heights ??= new Float32Array(grid.heights);
    for (const i of high) {
      heights[i] = levelOf(levels, grid.heights[i] as number);
      built[i] = 1;
    }
    const topM = (levels[levels.length - 1] as { topM: number }).topM + TALLER_M;
    for (const i of beside) {
      if (built[i] === 0 && (grid.heights[i] as number) <= topM) heights[i] = building.groundM;
    }
  }
  return {
    grid: heights === null ? grid : { ...grid, heights },
    built,
    ground: groundOf(grid, heights ?? grid.heights, built),
  };
}

/** The grid's cells with data inside a building's outline, and those beside its wall. */
function cellsAt(
  grid: HeightGrid,
  building: SiteBuilding,
): { readonly inside: number[]; readonly beside: number[] } {
  const inside: number[] = [];
  const beside: number[] = [];
  if (building.outline.length < OUTLINE_MIN) return { inside, beside };
  const { cols, rows, stepM } = grid;
  const box = ringBox(building.outline, WALL_M);
  const fromCol = Math.max(0, Math.floor((box.west - grid.west) / stepM));
  const toCol = Math.min(cols - 1, Math.floor((box.east - grid.west) / stepM));
  const fromRow = Math.max(0, Math.floor((box.south - grid.south) / stepM));
  const toRow = Math.min(rows - 1, Math.floor((box.north - grid.south) / stepM));
  for (let row = fromRow; row <= toRow; row += 1) {
    for (let col = fromCol; col <= toCol; col += 1) {
      const i = row * cols + col;
      if (Number.isNaN(grid.heights[i] as number)) continue;
      const at = cellMiddle(grid, col, row);
      if (pointInside(at, building.outline)) inside.push(i);
      else if (distanceToRing(at, building.outline) <= WALL_M) beside.push(i);
    }
  }
  return { inside, beside };
}
