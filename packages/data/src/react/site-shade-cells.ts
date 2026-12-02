import type { HeightGrid, RoofScene, SiteBuilding, SiteLineUp } from '@heliogrid/domain';
import {
  CUT_CELL_M,
  cleanHeightsOf,
  groundHeightAt,
  mapCutOf,
  placedCellsOf,
  roofCutsOf,
} from '@heliogrid/domain/studio-kernel';
import type { GroundSpan, ShadeLayer } from './site-layer';

/**
 * The site's shade and sunlight as the scene draws them (`T-M05-002`, part g): which of the height
 * map's cells cast the site's shadows, and which pieces of each roof's sunlight lie on the roof.
 * The scene only turns them into its meshes. The map is cut under the drawn roofs by the one shade
 * model's rule (`site-sun-blockers.ts`), so the shadows, Sunlight and the chart see the same map.
 * What casts is the map made clean (`cleanHeightsOf`, I4): a building's cells stand as blocks —
 * a flat top at their level, upright walls down to the ground beside them — and what is no building
 * (the ground, a tree) is one smooth surface from cell to cell, as a scan's rough cells standing
 * each as a column would speckle the picture with their own small shadows.
 */

export type GroundOutline = readonly { readonly east: number; readonly north: number }[];

/** The drawn roofs the map is cut under: their outlines and the model's levels, in the design's order. */
export interface DrawnCuts {
  readonly roofs: readonly { readonly corners: GroundOutline }[];
  readonly levels: RoofScene['levels'];
}

/** What stands under this over the ground it stands on is the ground: it casts nothing. */
const STANDS_M = 1;
/** A block this much over what stands beside it has a wall there. */
const WALL_MIN_M = 0.25;
const XYZ = 3;
const MIDDLE = 0.5;
/** A cell's square as two triangles, by its corners: south-west, south-east, north-east; and back. */
const QUAD = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
  [1, 1],
  [0, 1],
] as const;
/** A cell's four sides: the neighbour across each, and the side's two corners on the cell's square. */
const SIDES = [
  { dc: 1, dr: 0, from: [1, 0], to: [1, 1] },
  { dc: -1, dr: 0, from: [0, 1], to: [0, 0] },
  { dc: 0, dr: 1, from: [1, 1], to: [0, 1] },
  { dc: 0, dr: -1, from: [0, 0], to: [1, 0] },
] as const;
/** The four cells that meet at a corner of the grid's lines. */
const ROUND_A_CORNER = [
  [-1, -1],
  [0, -1],
  [-1, 0],
  [0, 0],
] as const;

const NONE_LEFT_OUT = () => false;

/** The site's grids as shade layers: each with its buildings made clean, worked once for the data. */
export function shadeLayersOf(
  layers: readonly { readonly grid: HeightGrid; readonly skip: GroundSpan | null }[],
  buildings: readonly SiteBuilding[],
): ShadeLayer[] {
  return layers.map(({ grid, skip }) => {
    const clean = cleanHeightsOf(grid, buildings);
    return { grid, clean: clean.grid, built: clean.built, ground: clean.ground, skip };
  });
}

/**
 * The layer's cells as the scene stands them, read a cell `CUT_CELL_M` a side and placed by the
 * line-up: one tiling of the ground for the caster and the catcher alike, so a top never shades
 * itself. A building's cell is a block at its level; any other cell is a square of the smooth
 * ground, each corner the mean of the cells of ground that meet there.
 */
function cellsOf(layer: ShadeLayer, lineUp: SiteLineUp) {
  const map = placedCellsOf(layer.grid, lineUp, CUT_CELL_M);
  const clean = placedCellsOf(layer.clean, lineUp, CUT_CELL_M);
  const { cols, rows, step, east0, north0 } = map;
  const every = Math.max(1, Math.round(CUT_CELL_M / layer.grid.stepM));
  const { skip } = layer;
  /** The cell is this layer's to stand: on the grid, with data, on no ground a sharper grid covers. */
  const stands = (c: number, r: number) => {
    if (c < 0 || r < 0 || c >= cols || r >= rows || Number.isNaN(clean.heightAt(c, r)))
      return false;
    if (skip === null) return true;
    const east = layer.grid.west + (c + MIDDLE) * step;
    const north = layer.grid.south + (r + MIDDLE) * step;
    return !(east >= skip.west && east < skip.east && north >= skip.south && north < skip.north);
  };
  const built = (c: number, r: number) =>
    stands(c, r) && layer.built[r * every * layer.grid.cols + c * every] === 1;
  /**
   * The smooth ground at a corner of the grid's lines, lifted, as the mean of the cells of ground
   * round it but those `leftOut`; `NaN` where no ground meets it.
   */
  const groundAt = (
    cornerC: number,
    cornerR: number,
    leftOut: (c: number, r: number) => boolean = NONE_LEFT_OUT,
  ) => {
    let sum = 0;
    let count = 0;
    for (const [dc, dr] of ROUND_A_CORNER) {
      const c = cornerC + dc;
      const r = cornerR + dr;
      if (!stands(c, r) || built(c, r) || leftOut(c, r)) continue;
      sum += clean.heightAt(c, r);
      count += 1;
    }
    return count === 0 ? Number.NaN : sum / count + lineUp.lift;
  };
  /** A cell's square, each corner at the height `at` gives it: x east, y up, z south. */
  const square = (c: number, r: number, at: (cornerC: number, cornerR: number) => number) =>
    QUAD.flatMap(([dc, dr]) => [
      east0 + (c + dc) * step,
      at(c + dc, r + dr),
      -(north0 + (r + dr) * step),
    ]);
  /** Where the line-up puts a cell's middle: the drawn roofs are judged there. */
  const placed = (c: number, r: number) => ({
    east: east0 + (c + MIDDLE) * step,
    north: north0 + (r + MIDDLE) * step,
  });
  const levelAt = (c: number, r: number) => clean.heightAt(c, r) + lineUp.lift;
  /** The ground a cell stands on, on the map's own datum: a hill's ground is no caster. */
  const groundUnder = (c: number, r: number) =>
    groundHeightAt(layer.ground, {
      east: layer.grid.west + (c + MIDDLE) * step,
      north: layer.grid.south + (r + MIDDLE) * step,
    });
  return {
    ...{ map, cols, rows, step, east0, north0 },
    ...{ stands, built, groundAt, groundUnder, square, placed, levelAt },
  };
}

/** An upright wall along one side of a cell, from `low` at each of its two corners up to `high`. */
function wallOf(
  cells: ReturnType<typeof cellsOf>,
  c: number,
  r: number,
  side: (typeof SIDES)[number],
  low: readonly [number, number],
  high: number,
): number[] {
  const { step, east0, north0 } = cells;
  const [fc, fr] = side.from;
  const [tc, tr] = side.to;
  const a = [east0 + (c + fc) * step, -(north0 + (r + fr) * step)] as const;
  const b = [east0 + (c + tc) * step, -(north0 + (r + tr) * step)] as const;
  return [
    ...[a[0], low[0], a[1]],
    ...[b[0], low[1], b[1]],
    ...[b[0], high, b[1]],
    ...[a[0], low[0], a[1]],
    ...[b[0], high, b[1]],
    ...[a[0], high, a[1]],
  ];
}

/**
 * The site as one shadow caster (*the shadows are the whole site's*): each building's cell a
 * block — its flat top, and a wall down each side to a lower block or to the ground — and the
 * smooth surface of what is no building wherever it stands a metre over the ground it stands on (a
 * tree, a wall; never a hill's own ground). The drawn roofs are left out — the model casts its own.
 */
export function shadeCasterOf(
  layer: ShadeLayer,
  drawn: DrawnCuts,
  lineUp: SiteLineUp,
): Float32Array {
  const cells = cellsOf(layer, lineUp);
  const { map, cols, rows, stands, built, groundAt, groundUnder, square, placed, levelAt } = cells;
  const cut = mapCutOf(roofCutsOf(drawn.roofs, drawn.levels), map);
  // A cell the drawn roofs take: judged where the line-up puts it, by what the map itself reads
  // there, as the shade model judges it. Its height is no part of the ground beside it.
  const taken = (c: number, r: number) =>
    stands(c, r) && cut(placed(c, r), map.heightAt(c, r) + lineUp.lift);
  const block = (c: number, r: number) => built(c, r) && !taken(c, r);
  const ground = (cornerC: number, cornerR: number) => groundAt(cornerC, cornerR, taken);
  /** A block: its flat top, and a wall down each side to a lower block's top, else to the ground. */
  const blockAt = (c: number, r: number): number[] => {
    const level = levelAt(c, r);
    const made = square(c, r, () => level);
    for (const side of SIDES) {
      const lows = block(c + side.dc, r + side.dr)
        ? ([levelAt(c + side.dc, r + side.dr), levelAt(c + side.dc, r + side.dr)] as const)
        : // The ground at the side's two corners; the datum where no ground meets them.
          ([side.from, side.to].map(([dc, dr]) => {
            const under = ground(c + dc, r + dr);
            return Number.isNaN(under) ? lineUp.lift : Math.min(under, level);
          }) as [number, number]);
      if (level - Math.min(...lows) >= WALL_MIN_M) {
        made.push(...wallOf(cells, c, r, side, lows, level));
      }
    }
    return made;
  };
  /** A cell of the smooth surface, where it stands over the ground it stands on; else nothing. */
  const smoothAt = (c: number, r: number): number[] => {
    const smooth = square(c, r, ground);
    const high = Math.max(...QUAD.map((_, k) => smooth[k * XYZ + 1] as number));
    return high - lineUp.lift - groundUnder(c, r) >= STANDS_M ? smooth : [];
  };
  const positions: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!stands(c, r) || taken(c, r)) continue;
      positions.push(...(built(c, r) ? blockAt(c, r) : smoothAt(c, r)));
    }
  }
  return new Float32Array(positions);
}

/**
 * The site as the shadows' catcher: the caster's own tiling, every cell of it — a building's cell
 * flat at its level, the ground smooth. The picture is a view straight down, so a neighbour's top
 * on it catches shade where that top stands — never the shade its own building throws on the
 * ground under it. The scene samples the shadows up there and draws them flat on the picture.
 */
export function shadeCatcherOf(layer: ShadeLayer, lineUp: SiteLineUp): Float32Array {
  const { cols, rows, stands, built, groundAt, square, levelAt } = cellsOf(layer, lineUp);
  const positions: number[] = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!stands(c, r)) continue;
      const level = levelAt(c, r);
      positions.push(...square(c, r, built(c, r) ? () => level : groundAt));
    }
  }
  return new Float32Array(positions);
}
