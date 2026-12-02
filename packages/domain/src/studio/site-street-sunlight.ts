import type { GroundBox } from './ground';
import type { HeightGrid } from './site-data';
import { heightAt } from './site-grid';
import { layerAt } from './site-skyline';
import { SUN_EYE_M, type SunBlockers } from './site-sun-blockers';
import { type SunSample, seenFrom, sunShareOf } from './site-sunlight';

/**
 * Sunlight on the whole street (`T-M05-002`, S2.6, H8, H11): the share of the year's sun each metre
 * of the scan keeps, worked out by the one shade model the roofs and the chart read, from an eye
 * just over the model's own height there — on a drawn roof, its top — so the street, a roof's
 * number and the chart cannot disagree. A metre the model does not reach has none (`NaN`).
 */

/** The street's grid: its south-west corner, its cell, and how many cells across and up. */
export interface StreetBox {
  readonly west: number;
  readonly south: number;
  readonly cellM: number;
  readonly cols: number;
  readonly rows: number;
}

/** A band of the street's rows, worked at once: the Web Worker sends them back as they come. */
export interface StreetSunlightBand {
  readonly fromRow: number;
  readonly rows: number;
  /** Row after row, west to east, from the band's south row; `NaN` where the model has no ground. */
  readonly shares: Float32Array;
}

/** The street is read a metre a cell, as the roofs are; the page draws it smooth between them. */
const STREET_CELL_M = 1;
/** A weak phone works only round the roofs, this far out. */
const ROOFS_ROOM_M = 1;

/**
 * The street's grid: over every grid of the scan; on a weak phone, over the roofs alone with a
 * metre round them (`roofs`); `null` with no scan.
 */
export function streetBoxOf(
  grids: readonly HeightGrid[],
  roofs: GroundBox | null,
): StreetBox | null {
  if (grids.length === 0) return null;
  const box =
    roofs === null
      ? {
          west: Math.min(...grids.map((grid) => grid.west)),
          south: Math.min(...grids.map((grid) => grid.south)),
          east: Math.max(...grids.map((grid) => grid.west + grid.cols * grid.stepM)),
          north: Math.max(...grids.map((grid) => grid.south + grid.rows * grid.stepM)),
        }
      : {
          west: roofs.west - ROOFS_ROOM_M,
          south: roofs.south - ROOFS_ROOM_M,
          east: roofs.east + ROOFS_ROOM_M,
          north: roofs.north + ROOFS_ROOM_M,
        };
  return {
    west: box.west,
    south: box.south,
    cellM: STREET_CELL_M,
    cols: Math.ceil((box.east - box.west) / STREET_CELL_M),
    rows: Math.ceil((box.north - box.south) / STREET_CELL_M),
  };
}

/** Rows `fromRow` to `fromRow + rows` of the street's sunlight. */
export function streetSunlightOf(
  blockers: SunBlockers,
  box: StreetBox,
  fromRow: number,
  rows: number,
  samples: readonly SunSample[],
): StreetSunlightBand {
  const shares = new Float32Array(rows * box.cols).fill(Number.NaN);
  for (let row = 0; row < rows; row += 1) {
    const north = box.south + (fromRow + row + 0.5) * box.cellM;
    for (let col = 0; col < box.cols; col += 1) {
      const at = { east: box.west + (col + 0.5) * box.cellM, north };
      const layer = layerAt(blockers, at);
      if (layer === null) continue;
      const height = heightAt(layer, at);
      if (Number.isNaN(height)) continue;
      const eye = { ...at, height: height + SUN_EYE_M };
      shares[row * box.cols + col] = sunShareOf(
        seenFrom(blockers, eye),
        samples,
        blockers.sky.share,
      );
    }
  }
  return { fromRow, rows, shares };
}
