import {
  type HeightGrid,
  pointInside,
  type RoofScene,
  type RoofSunlight,
  type SiteLineUp,
  type SunlightKey,
  sunlightKeyAt,
} from '@heliogrid/domain';
import { CUT_CELL_M, mapCutOf, placedCellsOf, roofCutsOf } from '@heliogrid/domain/studio-kernel';

/**
 * The site's shade and sunlight as the scene draws them (`T-M05-002`, part g): which of the height
 * map's cells cast the site's shadows, and which pieces of each roof's sunlight lie on the roof.
 * The scene only turns them into its meshes. The map is cut under the drawn roofs by the one shade
 * model's rule (`site-sun-blockers.ts`), so the shadows, Sunlight and the chart see the same map.
 */

export type GroundOutline = readonly { readonly east: number; readonly north: number }[];

/** The drawn roofs the map is cut under: their outlines and the model's levels, in the design's order. */
export interface DrawnCuts {
  readonly roofs: readonly { readonly corners: GroundOutline }[];
  readonly levels: RoofScene['levels'];
}

/** Ground lower than this casts nothing. */
const GROUND_M = 0.5;
const XYZ = 3;
const MIDDLE = 0.5;
/** A cell's two triangles, by its corners: south-west, south-east, north-east; and back. */
const QUAD = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
  [1, 1],
  [0, 1],
] as const;

/**
 * The map's cells as triangles' corners, x east, y up, z south, standing where the person lined the
 * map up, as the height view does: each cell with data that `keep` keeps, from its corners' heights
 * and its middle where the line-up puts it.
 */
function cellTriangles(
  grid: HeightGrid,
  lineUp: SiteLineUp,
  keep: (heights: readonly number[], placed: { east: number; north: number }) => boolean,
): Float32Array {
  const { cols, rows, step, east0, north0, heightAt } = placedCellsOf(grid, lineUp, CUT_CELL_M);
  const positions = new Float32Array(cols * rows * QUAD.length * XYZ);
  let at = 0;
  for (let r = 0; r < rows - 1; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const hs = QUAD.map(([dc, dr]) => heightAt(c + dc, r + dr));
      if (hs.some(Number.isNaN)) continue;
      if (!keep(hs, { east: east0 + (c + 1) * step, north: north0 + (r + 1) * step })) continue;
      QUAD.forEach(([dc, dr], k) => {
        const x = east0 + (c + dc + MIDDLE) * step;
        const z = -(north0 + (r + dr + MIDDLE) * step);
        positions.set([x, (hs[k] as number) + lineUp.lift, z], at * XYZ);
        at += 1;
      });
    }
  }
  return positions.subarray(0, at * XYZ);
}

/**
 * The height map as one shadow caster (*the shadows are the whole site's*). The drawn roofs are
 * left out — the model casts its own — and so is the bare ground.
 */
export function shadeCasterOf(
  grid: HeightGrid,
  drawn: DrawnCuts,
  lineUp: SiteLineUp,
): Float32Array {
  const cuts = roofCutsOf(drawn.roofs, drawn.levels);
  const cut = mapCutOf(cuts, placedCellsOf(grid, lineUp, CUT_CELL_M));
  return cellTriangles(grid, lineUp, (hs, placed) => {
    const highM = Math.max(...hs);
    // The roofs are drawn on the picture: the cell is judged where the line-up puts it.
    return highM >= GROUND_M && !cut(placed, highM + lineUp.lift);
  });
}

/**
 * The height map as the shadows' catcher: every cell of it at the height the map reads, on the
 * caster's own corners. The picture is a view straight down, so a neighbour's top on it catches
 * shade where that top stands — never the shade its own building throws on the ground under it.
 * The scene samples the shadows up there and draws them flat on the picture.
 */
export function shadeCatcherOf(grid: HeightGrid, lineUp: SiteLineUp): Float32Array {
  return cellTriangles(grid, lineUp, () => true);
}

/**
 * A square of sunlight on a roof: its middle, half its side, the share of sun it keeps, and where
 * that share sits on the key, 0 (the site's shadiest) to 1 (its sunniest).
 */
export interface SunlightPiece {
  readonly east: number;
  readonly north: number;
  readonly half: number;
  readonly share: number;
  readonly onKey: number;
}

/** A metre astride the roof's edge is drawn in pieces this many a side, those inside alone. */
const EDGE_SPLIT = 4;
const SQUARE = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
] as const;

/**
 * A roof's sunlight as squares on its top (board G24): a metre wholly on the roof whole, and one
 * astride its edge as the pieces of it that lie on the roof, so nothing hangs past the walls.
 */
export function sunlightPiecesOf(
  sunlight: RoofSunlight,
  corners: GroundOutline,
  key: SunlightKey,
): SunlightPiece[] {
  const half = sunlight.cellM * MIDDLE;
  const step = sunlight.cellM / EDGE_SPLIT;
  return sunlight.cells.flatMap(({ east, north, share }) => {
    const onKey = sunlightKeyAt(key, share);
    const whole = SQUARE.every(([de, dn]) =>
      pointInside({ east: east + de * half, north: north + dn * half }, corners),
    );
    if (whole) return [{ east, north, half, share, onKey }];
    const pieces: SunlightPiece[] = [];
    for (let i = 0; i < EDGE_SPLIT; i += 1) {
      for (let j = 0; j < EDGE_SPLIT; j += 1) {
        const at = {
          east: east - half + (i + MIDDLE) * step,
          north: north - half + (j + MIDDLE) * step,
        };
        if (pointInside(at, corners)) pieces.push({ ...at, half: step * MIDDLE, share, onKey });
      }
    }
    return pieces;
  });
}
