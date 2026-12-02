import type { GroundPoint } from './ground';
import { pointInside } from './roof-shape';
import type { ShadeField } from './shade-field';
import type { HeightGrid, SiteLineUp } from './site-data';
import { gridCoarsened, ringBox } from './site-grid';
import type { RoofCut } from './site-map-cut';
import type { OwnBuilding } from './site-roof-reads';
import { SUN_REACH_M } from './site-skyline';
import { mapLayersOf } from './site-sun-blockers';

/**
 * The shade field (`T-M05-002`, I4): the height map itself as what casts the 3D view's shadows —
 * every cell at its own height, a tree as the scan reads it, never a shape that stands for it. It
 * is the shade model's own map (`site-sun-blockers.ts`): moved where the person lined it up, cut
 * out under their drawn roofs by the one rule, read out to the one reach. The drawn roofs are not
 * laid in — the 3D model casts its own shadows from its true shape. How a sun lights it is
 * `site-shade-light.ts`.
 */

/** A field holds this many cells a side at the most: a wider site is read on wider cells. */
export const SHADE_FIELD_MOST = 2048;

/** How the shade is marched and lit: the scene's shader reads the same numbers. */
export const SHADE_MARCH = {
  /** A spot's own cell is never its shade: the march starts this far out. */
  startM: 0.25,
  /** The march reads the map this share of a cell on. */
  cellShare: 0.5,
  /** It reads the map this many times in one stretch, and passes a stretch nothing in can shade. */
  stretchReads: 16,
  /** How far out it looks: the shade model's own reach. */
  reachM: SUN_REACH_M,
  /** Shade on the picture is caught this far over the map: a scan's rough cells shade none of it. */
  overM: 0.1,
  /** Half the sun's width in the sky, in radians: a shadow's edge is soft by it. */
  sunHalfRad: 0.004_643,
} as const;

/** A grid whose cells are this many times the field's, or more, is read smooth between them. */
const COARSER = 1.5;
/** A cell with no height takes the lowest ground within a block this wide each side of its own. */
const GROUND_BLOCK_M = 2;
/** A grid's cells and where they lie. */
type GridFrame = Pick<ShadeField, 'west' | 'south' | 'stepM' | 'cols' | 'rows'>;

/** A value of a grid at a spot, between its four nearest cells; the edge's own past the edge. */
export function between(values: Float32Array, grid: GridFrame, at: GroundPoint): number {
  const { cols, rows } = grid;
  const x = (at.east - grid.west) / grid.stepM - 0.5;
  const y = (at.north - grid.south) / grid.stepM - 0.5;
  const col = Math.min(cols - 1, Math.max(0, Math.floor(x)));
  const row = Math.min(rows - 1, Math.max(0, Math.floor(y)));
  const right = Math.min(cols - 1, col + 1);
  const above = Math.min(rows - 1, row + 1);
  const tx = Math.min(1, Math.max(0, x - col));
  const ty = Math.min(1, Math.max(0, y - row));
  const low =
    (values[row * cols + col] as number) * (1 - tx) + (values[row * cols + right] as number) * tx;
  const high =
    (values[above * cols + col] as number) * (1 - tx) +
    (values[above * cols + right] as number) * tx;
  return low * (1 - ty) + high * ty;
}

/** Whether a grid's cells hold a spot. */
export const holds = (grid: GridFrame, at: GroundPoint) =>
  at.east >= grid.west &&
  at.north >= grid.south &&
  at.east < grid.west + grid.cols * grid.stepM &&
  at.north < grid.south + grid.rows * grid.stepM;

/**
 * A grid's height at a spot, between its four nearest cells — a metre grid read on finer cells is
 * then one smooth surface, never steps a metre wide that each cast a shade of their own. Where one
 * of the four has no height, the spot's own cell as it is.
 */
function smoothAt(layer: HeightGrid, at: GroundPoint): number {
  const smooth = between(layer.heights, layer, at);
  if (!Number.isNaN(smooth)) return smooth;
  const row = Math.min(layer.rows - 1, Math.floor((at.north - layer.south) / layer.stepM));
  const col = Math.min(layer.cols - 1, Math.floor((at.east - layer.west) / layer.stepM));
  return layer.heights[row * layer.cols + col] as number;
}

/**
 * Lays one grid's cells over the field's, where the grid lies: a grid of the field's own cells as
 * it is, a coarser one smooth between its cells. A cell with no height stays `NaN`.
 */
function lay(heights: Float32Array, frame: GridFrame, layer: HeightGrid): void {
  const { west, south, stepM, cols, rows } = frame;
  const coarser = layer.stepM > stepM * COARSER;
  const fromCol = Math.max(0, Math.ceil((layer.west - west) / stepM - 0.5));
  const fromRow = Math.max(0, Math.ceil((layer.south - south) / stepM - 0.5));
  for (let r = fromRow; r < rows; r += 1) {
    const north = south + (r + 0.5) * stepM;
    const row = Math.floor((north - layer.south) / layer.stepM);
    if (row >= layer.rows) break;
    for (let c = fromCol; c < cols; c += 1) {
      const east = west + (c + 0.5) * stepM;
      const col = Math.floor((east - layer.west) / layer.stepM);
      if (col >= layer.cols) break;
      heights[r * cols + c] = coarser
        ? smoothAt(layer, { east, north })
        : (layer.heights[row * layer.cols + col] as number);
    }
  }
}

/** The lowest height in each block of the field, `blockCells` a side; `Infinity` where none is. */
function blockLows(heights: Float32Array, cols: number, rows: number, blockCells: number) {
  const across = Math.ceil(cols / blockCells);
  const up = Math.ceil(rows / blockCells);
  const lows = new Float32Array(across * up).fill(Number.POSITIVE_INFINITY);
  for (let r = 0; r < rows; r += 1) {
    const block = Math.floor(r / blockCells) * across;
    for (let c = 0; c < cols; c += 1) {
      const h = heights[r * cols + c] as number;
      const b = block + Math.floor(c / blockCells);
      if (h < (lows[b] as number)) lows[b] = h;
    }
  }
  /** The lowest of a block and the eight round it. */
  return (col: number, row: number): number => {
    let low = Number.POSITIVE_INFINITY;
    for (let r = Math.max(0, row - 1); r <= Math.min(up - 1, row + 1); r += 1) {
      for (let c = Math.max(0, col - 1); c <= Math.min(across - 1, col + 1); c += 1) {
        low = Math.min(low, lows[r * across + c] as number);
      }
    }
    return low;
  };
}

/** The box the grids cover, on cells the sharpest grid's size — wider where the site is too wide. */
function frameOf(layers: readonly HeightGrid[]) {
  const west = Math.min(...layers.map((layer) => layer.west));
  const south = Math.min(...layers.map((layer) => layer.south));
  const east = Math.max(...layers.map((layer) => layer.west + layer.cols * layer.stepM));
  const north = Math.max(...layers.map((layer) => layer.south + layer.rows * layer.stepM));
  let stepM = Math.min(...layers.map((layer) => layer.stepM));
  while (Math.max(east - west, north - south) / stepM > SHADE_FIELD_MOST) stepM *= 2;
  const cols = Math.round((east - west) / stepM);
  const rows = Math.round((north - south) / stepM);
  return { west, south, stepM, cols, rows };
}

/**
 * Where shade is caught: the map's own height, and at a cell with none the lowest ground beside
 * it. Those cells of `casts` are set to `lowM`: they cast nothing.
 */
function standsOf(casts: Float32Array, cols: number, rows: number, stepM: number, lowM: number) {
  const blockCells = Math.max(1, Math.round(GROUND_BLOCK_M / stepM));
  const lowRound = blockLows(casts, cols, rows, blockCells);
  const stands = new Float32Array(casts);
  for (let i = 0; i < casts.length; i += 1) {
    if (!Number.isNaN(casts[i] as number)) continue;
    const low = lowRound(
      Math.floor((i % cols) / blockCells),
      Math.floor(Math.floor(i / cols) / blockCells),
    );
    stands[i] = low === Number.POSITIVE_INFINITY ? lowM : low;
    casts[i] = lowM;
  }
  return stands;
}

/**
 * The field over the map's grids, the sharpest first — each spot read on the first grid that holds
 * it, as the shade model reads it (`layerAt`); `null` with no grid, or none with a height.
 */
export function shadeFieldOf(
  layers: readonly HeightGrid[],
  own: readonly OwnBuilding[] = [],
): ShadeField | null {
  if (layers.length === 0) return null;
  const frame = frameOf(layers);
  const { stepM, cols, rows } = frame;
  const casts = new Float32Array(cols * rows).fill(Number.NaN);
  // The coarsest first, so the sharpest that holds a spot is what is read there. On a field of
  // wider cells each cell is the highest of those it holds, so a thin wall stays.
  for (const layer of [...layers].reverse()) {
    const wider = Math.round(stepM / layer.stepM);
    lay(casts, frame, wider > 1 ? gridCoarsened(layer, wider) : layer);
  }
  let lowM = Number.POSITIVE_INFINITY;
  let topM = Number.NEGATIVE_INFINITY;
  for (const h of casts) {
    if (h < lowM) lowM = h;
    if (h > topM) topM = h;
  }
  if (lowM === Number.POSITIVE_INFINITY) return null;
  const stands = standsOf(casts, cols, rows, stepM, lowM);
  return { ...frame, casts, stands, feet: feetOf(stands, frame, own), lowM, topM };
}

/**
 * Where the drawn roofs' own shade is caught: where the map's is, and inside each building a drawn
 * roof stands on, no higher than the ground that building stands on.
 */
function feetOf(stands: Float32Array, frame: GridFrame, own: readonly OwnBuilding[]): Float32Array {
  const feet = new Float32Array(stands);
  const { west, south, stepM, cols, rows } = frame;
  for (const { outline, footM } of own) {
    const box = ringBox(outline);
    const toCol = Math.min(cols - 1, Math.floor((box.east - west) / stepM));
    const toRow = Math.min(rows - 1, Math.floor((box.north - south) / stepM));
    for (let r = Math.max(0, Math.floor((box.south - south) / stepM)); r <= toRow; r += 1) {
      for (let c = Math.max(0, Math.floor((box.west - west) / stepM)); c <= toCol; c += 1) {
        const at = { east: west + (c + 0.5) * stepM, north: south + (r + 0.5) * stepM };
        const i = r * cols + c;
        if (footM < (feet[i] as number) && pointInside(at, outline)) feet[i] = footM;
      }
    }
  }
  return feet;
}

/**
 * The site's field from what the shade model is made of: each area's grids, the line-up, the
 * drawn roofs' cuts, and the scan's buildings those roofs stand on.
 */
export function siteShadeFieldOf(input: {
  readonly areas: readonly { readonly grid: HeightGrid; readonly surround: HeightGrid }[];
  readonly lineUp: SiteLineUp;
  readonly cuts: readonly RoofCut[];
  readonly own?: readonly OwnBuilding[];
}): ShadeField | null {
  return shadeFieldOf(mapLayersOf(input.areas, input.lineUp, input.cuts), input.own);
}
