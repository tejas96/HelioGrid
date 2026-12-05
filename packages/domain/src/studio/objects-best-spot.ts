import type { Coordinate } from '../format/areas';
import type { GroundPoint } from './ground';
import { pointInside } from './roof-shape';
import { sunAt } from './sun';

/**
 * Best spot (`T-M05-003`, frame 16): for a thing that can move, the place on its roof where its
 * shadow falls on the roof least over a year — the 21st of each month, every hour from 8:00 to
 * 17:00 — kept a half-size and its keep-clear gap in from the roof's edge.
 */

export interface BestSpotInput {
  /** The thing's place, its footprint's half sizes and its height above its foot. */
  readonly at: GroundPoint;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly heightM: number;
  readonly keepClearM: number;
  /** The roof it stands on: its outline. */
  readonly roof: readonly GroundPoint[];
  readonly place: Coordinate;
  readonly year: number;
}

/** The roof is tried every this many metres. */
const STEP_M = 0.5;
/** A spot must take at least this share less shade than where the thing stands to be offered. */
const BETTER_SHARE = 0.9;

interface Sun {
  readonly e: number;
  readonly n: number;
  readonly runPerM: number;
}

function sunsOfYear(place: Coordinate, year: number): Sun[] {
  const suns: Sun[] = [];
  const shiftH = place.longitude / 15;
  for (let month = 0; month < 12; month += 1) {
    for (let hour = 8; hour <= 17; hour += 1) {
      const sun = sunAt(place, Date.UTC(year, month, 21) + (hour - shiftH) * 3_600_000);
      if (sun.elevationDegrees <= 2) continue;
      const az = (sun.azimuthDegrees * Math.PI) / 180;
      suns.push({
        e: Math.sin(az),
        n: Math.cos(az),
        runPerM: 1 / Math.tan((sun.elevationDegrees * Math.PI) / 180),
      });
    }
  }
  return suns;
}

/** How much of its roof a thing at `at` shades over the year: its shadow's samples on the roof. */
function shadeOn(at: GroundPoint, input: BestSpotInput, suns: readonly Sun[]): number {
  let shade = 0;
  for (const sun of suns) {
    const reach = input.heightM * sun.runPerM;
    for (let d = STEP_M; d <= reach; d += STEP_M) {
      if (pointInside({ east: at.east - sun.e * d, north: at.north - sun.n * d }, input.roof))
        shade += 1;
    }
  }
  return shade;
}

/** Each corner of the footprint, with its keep-clear gap, stands on the roof. */
function fits(at: GroundPoint, input: BestSpotInput): boolean {
  const w = input.halfWidth + input.keepClearM;
  const d = input.halfDepth + input.keepClearM;
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ].every(([e, n]) =>
    pointInside({ east: at.east + (e ?? 0), north: at.north + (n ?? 0) }, input.roof),
  );
}

/** The best spot on the roof, or `null` when the thing already stands about as well as it can. */
export function bestSpotOf(input: BestSpotInput): GroundPoint | null {
  const suns = sunsOfYear(input.place, input.year);
  const now = shadeOn(input.at, input, suns);
  const east = input.roof.map((p) => p.east);
  const north = input.roof.map((p) => p.north);
  let best: { at: GroundPoint; shade: number } | null = null;
  for (let e = Math.min(...east); e <= Math.max(...east); e += STEP_M) {
    for (let n = Math.min(...north); n <= Math.max(...north); n += STEP_M) {
      const at = { east: e, north: n };
      if (!fits(at, input)) continue;
      const shade = shadeOn(at, input, suns);
      if (best === null || shade < best.shade) best = { at, shade };
    }
  }
  if (best === null || best.shade >= now * BETTER_SHARE) return null;
  return best.at;
}

/**
 * The share of the roof's sun over a year a thing takes (`T-M05-003`, frame 14, the Sun label):
 * the hours its shadow lies on the roof, over the hours of sun the whole roof gets — each sampled
 * every half metre. Shade the roof already has is not taken off, so it reads a little high there.
 */
export function sunTakenOf(input: BestSpotInput): number {
  const suns = sunsOfYear(input.place, input.year);
  const east = input.roof.map((p) => p.east);
  const north = input.roof.map((p) => p.north);
  let cells = 0;
  for (let e = Math.min(...east); e <= Math.max(...east); e += STEP_M) {
    for (let n = Math.min(...north); n <= Math.max(...north); n += STEP_M) {
      if (pointInside({ east: e, north: n }, input.roof)) cells += 1;
    }
  }
  if (cells === 0 || suns.length === 0) return 0;
  return Math.min(1, shadeOn(input.at, input, suns) / (cells * suns.length));
}

/** A thing anywhere — on its roof, on the ground beside one, found by the scan — and the roofs. */
export interface SunTakenInput {
  readonly at: GroundPoint;
  readonly halfWidth: number;
  readonly halfDepth: number;
  /** Its top, above the datum the roofs' tops are measured from. */
  readonly topM: number;
  /** Each roof: its outline and its top above the datum. */
  readonly roofs: readonly { readonly outline: readonly GroundPoint[]; readonly topM: number }[];
  readonly place: Coordinate;
  readonly year: number;
}

/**
 * The Sun label's share (`T-M05-003`, frames 14 and 15): the most of any one roof's yearly sun the
 * thing takes. Only the part of it above a roof's top can shade that roof, so a thing on its roof
 * takes what its height casts there, and a tree no taller than a roof takes none of it.
 */
export function sunTakenMostOf(input: SunTakenInput): number {
  let most = 0;
  for (const roof of input.roofs) {
    const heightM = input.topM - roof.topM;
    if (heightM <= 0) continue;
    const share = sunTakenOf({ ...input, heightM, keepClearM: 0, roof: roof.outline });
    most = Math.max(most, share);
  }
  return most;
}
