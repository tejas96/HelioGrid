import type { GroundPoint } from './ground';
import {
  at,
  type Box,
  boxOf,
  type Cell,
  canShade,
  type FinderInput,
  type FinderRoof,
  heightOf,
  inBox,
  partsOf,
  type Suns,
} from './objects-found-reads';
import { pointInside } from './roof-shape';
import type { HeightGrid } from './site-data';
import { type FoundObject, foundKeyOf, type ObjectKind } from './site-objects';

/** The finder's trees and bushes (`objects-found.ts`). */

/** A tree stands at least this far above the ground round it. */
const TREE_RISE_M = 2.5;
/** The ground round a cell is the lowest within this many cells of the coarse grid. */
const GROUND_REACH_CELLS = 8;
/** A crown smaller than this is a bush or noise; a crown bigger is split into tree-sized parts. */
const CROWN_MIN_M2 = 4;
const CROWN_MAX_M = 12;
/** Things this far from every roof are left out. */
const REACH_M = 60;

/** The lowest height within reach of one cell. */
function lowestAround(grid: HeightGrid, c: number, r: number): number {
  let low = Number.POSITIVE_INFINITY;
  const rows = [
    Math.max(0, r - GROUND_REACH_CELLS),
    Math.min(grid.rows - 1, r + GROUND_REACH_CELLS),
  ];
  const cols = [
    Math.max(0, c - GROUND_REACH_CELLS),
    Math.min(grid.cols - 1, c + GROUND_REACH_CELLS),
  ];
  for (let rr = rows[0] as number; rr <= (rows[1] as number); rr += 1) {
    for (let cc = cols[0] as number; cc <= (cols[1] as number); cc += 1) {
      const h = heightOf(grid, cc, rr);
      if (h < low) low = h;
    }
  }
  return Number.isFinite(low) ? low : Number.NaN;
}

/** The lowest height within reach of each cell: the ground under a crown. */
function groundOf(grid: HeightGrid): Float32Array {
  const ground = new Float32Array(grid.heights.length);
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) ground[r * grid.cols + c] = lowestAround(grid, c, r);
  }
  return ground;
}

/** The cells that stand above the ground round them, near the roofs and off every building. */
function crownMask(grid: HeightGrid, ground: Float32Array, input: FinderInput): Uint8Array {
  const near = boxOf(
    input.roofs.flatMap((roof) => roof.corners),
    REACH_M,
  );
  const blocks = [
    ...input.buildings.map((b) => b.outline),
    ...input.roofs.map((roof) => roof.corners),
  ];
  const blockBoxes: Box[] = blocks.map((outline) => boxOf(outline, 1));
  const onBuilding = (p: GroundPoint) =>
    blocks.some((outline, k) => inBox(p, blockBoxes[k] as Box) && pointInside(p, outline));
  const mask = new Uint8Array(grid.heights.length);
  for (let r = 0; r < grid.rows; r += 1) {
    for (let c = 0; c < grid.cols; c += 1) {
      const i = r * grid.cols + c;
      const rise = heightOf(grid, c, r) - (ground[i] ?? Number.NaN);
      const p = at(grid, { c, r });
      if (rise >= TREE_RISE_M && inBox(p, near) && !onBuilding(p)) mask[i] = 1;
    }
  }
  return mask;
}

/** The trees and bushes round the roofs: crowns off every building, above the ground round them. */
export function treesOf(input: FinderInput, suns: Suns): FoundObject[] {
  if (input.roofs.length === 0) return [];
  const found: FoundObject[] = [];
  for (const { surround: grid } of input.areas) {
    const ground = groundOf(grid);
    const mask = crownMask(grid, ground, input);
    for (const part of partsOf(mask, grid.cols, grid.rows)) {
      found.push(...crownsOf(grid, ground, part, input.roofs, suns));
    }
  }
  return found;
}

/** One crown from its cells: its box, its top and foot; `null` when it is small or shades no roof. */
function crownOf(
  grid: HeightGrid,
  ground: Float32Array,
  cells: readonly Cell[],
  roofs: readonly FinderRoof[],
  suns: Suns,
): FoundObject | null {
  const areaM2 = cells.length * grid.stepM * grid.stepM;
  if (areaM2 < CROWN_MIN_M2) return null;
  const box = boxOf(
    cells.map((cell) => at(grid, cell)),
    grid.stepM / 2,
  );
  const top = Math.max(...cells.map((cell) => heightOf(grid, cell.c, cell.r)));
  const foot = Math.min(...cells.map((cell) => ground[cell.r * grid.cols + cell.c] ?? top));
  const middle = { east: (box.west + box.east) / 2, north: (box.south + box.north) / 2 };
  const width = box.east - box.west;
  const depth = box.north - box.south;
  const height = top - foot;
  if (!canShade(middle, Math.max(width, depth) / 2, top, roofs, suns)) return null;
  // A tall crown narrow for its height is a palm; a low one a bush.
  const palm = Math.max(width, depth) < height * 0.45;
  const kind: ObjectKind = height < 3 ? 'bush' : palm ? 'palm' : 'tree';
  return {
    key: foundKeyOf(kind, middle),
    kind,
    at: middle,
    width,
    depth,
    height,
    footM: foot,
    outline: null,
    roof: null,
    sure: areaM2 >= 9 && height >= 3.5,
  };
}

/** One part's crowns: a part wider than a tree is split into tree-sized squares. */
function crownsOf(
  grid: HeightGrid,
  ground: Float32Array,
  part: readonly Cell[],
  roofs: readonly FinderRoof[],
  suns: Suns,
): FoundObject[] {
  const tiles = new Map<string, Cell[]>();
  const tileOf = (cells: number) => Math.floor((cells * grid.stepM) / CROWN_MAX_M);
  for (const cell of part) {
    const key = `${tileOf(cell.c)}:${tileOf(cell.r)}`;
    tiles.set(key, [...(tiles.get(key) ?? []), cell]);
  }
  return [...tiles.values()].flatMap((cells) => crownOf(grid, ground, cells, roofs, suns) ?? []);
}
