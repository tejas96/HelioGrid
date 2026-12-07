import type { Coordinate } from '../format/areas';
import type { GroundPoint } from './ground';
import { pointInside } from './roof-shape';
import type { HeightGrid, SiteBuilding } from './site-data';
import { sunAt } from './sun';

/** What the finder reads and the small helpers its parts share (`objects-found.ts`). */

export interface FinderRoof {
  readonly id: string;
  readonly corners: readonly GroundPoint[];
  /** Its top above the datum. */
  readonly topM: number;
}

export interface FinderInput {
  /** Each area's sharp grid and its coarse surround, as the site data sent them. */
  readonly areas: readonly { readonly grid: HeightGrid; readonly surround: HeightGrid }[];
  readonly buildings: readonly SiteBuilding[];
  /** The outlines of the house's own buildings (`ownBuildingsOf`): never a neighbour. */
  readonly own: readonly (readonly GroundPoint[])[];
  readonly roofs: readonly FinderRoof[];
  readonly place: Coordinate;
  readonly year: number;
}

export type Cell = { readonly c: number; readonly r: number };

export const at = (grid: HeightGrid, { c, r }: Cell): GroundPoint => ({
  east: grid.west + (c + 0.5) * grid.stepM,
  north: grid.south + (r + 0.5) * grid.stepM,
});
export const heightOf = (grid: HeightGrid, c: number, r: number) =>
  grid.heights[r * grid.cols + c] ?? Number.NaN;

/** The cells round one, side or corner, inside the grid. */
export function cellsRound(k: number, cols: number, rows: number): number[] {
  const c = k % cols;
  const r = (k - c) / cols;
  const round: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      const cc = c + dc;
      const rr = r + dr;
      if (cc >= 0 && rr >= 0 && cc < cols && rr < rows) round.push(rr * cols + cc);
    }
  }
  return round;
}

/** The parts of a mask that touch, side or corner. */
export function partsOf(mask: Uint8Array, cols: number, rows: number): Cell[][] {
  const seen = new Uint8Array(mask.length);
  const parts: Cell[][] = [];
  for (let i = 0; i < mask.length; i += 1) {
    if (mask[i] !== 1 || seen[i] === 1) continue;
    const part: Cell[] = [];
    const stack = [i];
    seen[i] = 1;
    while (stack.length > 0) {
      const k = stack.pop() as number;
      part.push({ c: k % cols, r: Math.floor(k / cols) });
      for (const n of cellsRound(k, cols, rows)) {
        if (mask[n] !== 1 || seen[n] === 1) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    parts.push(part);
  }
  return parts;
}

export interface Box {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}
export const boxOf = (points: readonly GroundPoint[], grow = 0): Box => ({
  west: Math.min(...points.map((p) => p.east)) - grow,
  south: Math.min(...points.map((p) => p.north)) - grow,
  east: Math.max(...points.map((p) => p.east)) + grow,
  north: Math.max(...points.map((p) => p.north)) + grow,
});
export const inBox = (p: GroundPoint, b: Box) =>
  p.east >= b.west && p.east <= b.east && p.north >= b.south && p.north <= b.north;

export type Suns = ReturnType<typeof sunsOf>;

/** The sun's directions the finder checks: toward the sun, with its rise per metre. */
export function sunsOf(
  place: Coordinate,
  year: number,
): { e: number; n: number; risePerM: number }[] {
  const suns: { e: number; n: number; risePerM: number }[] = [];
  const solarNoonShiftH = place.longitude / 15;
  for (const month of [11, 2, 5]) {
    for (let hour = 8; hour <= 17; hour += 1) {
      const sun = sunAt(
        place,
        Date.UTC(year, month, 21, 0, 0) + (hour - solarNoonShiftH) * 3_600_000,
      );
      if (sun.elevationDegrees <= 2) continue;
      const az = (sun.azimuthDegrees * Math.PI) / 180;
      suns.push({
        e: Math.sin(az),
        n: Math.cos(az),
        risePerM: Math.tan((sun.elevationDegrees * Math.PI) / 180),
      });
    }
  }
  return suns;
}

/**
 * A thing can shade a roof when, for one of the sun's directions, its shadow — from its top, as
 * long as its top stands over the roof — reaches the roof.
 */
export function canShade(
  middle: GroundPoint,
  radius: number,
  topM: number,
  roofs: readonly FinderRoof[],
  suns: Suns,
): boolean {
  for (const roof of roofs) {
    const over = topM - roof.topM;
    if (over <= 0) continue;
    const box = boxOf(roof.corners, radius);
    for (const sun of suns) {
      const reach = over / sun.risePerM;
      for (let d = 0; d <= reach; d += 0.5) {
        const p = { east: middle.east - sun.e * d, north: middle.north - sun.n * d };
        if (inBox(p, box) && (pointInside(p, roof.corners) || radius > 0.5)) return true;
      }
    }
  }
  return false;
}
