import type { GroundPoint } from './ground';
import type { ShadeField, ShadeHighest } from './shade-field';
import { between, holds, SHADE_MARCH } from './site-shade-field';

/**
 * The sun's light on the shade field (`T-M05-002`, I4): the shade's top over each spot for one sun
 * (`shadeTopAt`), and the light on a spot by its own height (`shadeLightOf`), soft at a shadow's
 * edge by the sun's own width. The scene's shader is this rule written for the GPU
 * (`scan-shade-glsl.ts`): it works the top once for each sun, and every thing it draws reads it.
 */

const RADIANS = Math.PI / 180;

/** Toward the sun along the ground, a unit step, and how much the sun rises for each metre of it. */
export interface SunWay {
  readonly east: number;
  readonly north: number;
  readonly rise: number;
}

/** The way to a sun at a bearing from north, this high over the horizon. */
export function sunWayOf(azimuthDeg: number, elevationDeg: number): SunWay {
  return {
    east: Math.sin(azimuthDeg * RADIANS),
    north: Math.cos(azimuthDeg * RADIANS),
    rise: Math.tan(elevationDeg * RADIANS),
  };
}

/**
 * The highest the field stands round each block of its cells — a stretch of the march long each
 * side — so the march passes a stretch that cannot shade without reading it: each block holds the
 * highest of its own cells and of the eight blocks round it, which is every cell within half a
 * stretch of any spot in it, and the cell more a read between two cells takes.
 */
export function shadeHighestOf(field: ShadeField): ShadeHighest {
  const blockCells = Math.max(1, Math.round(SHADE_MARCH.stretchReads * SHADE_MARCH.cellShare));
  const cols = Math.ceil(field.cols / blockCells);
  const rows = Math.ceil(field.rows / blockCells);
  const own = new Float32Array(cols * rows).fill(field.lowM);
  for (let r = 0; r < field.rows; r += 1) {
    const row = Math.floor(r / blockCells) * cols;
    for (let c = 0; c < field.cols; c += 1) {
      const h = field.casts[r * field.cols + c] as number;
      const b = row + Math.floor(c / blockCells);
      if (h > (own[b] as number)) own[b] = h;
    }
  }
  return { cols, rows, blockCells, heights: withRound(own, cols, rows) };
}

/** Each block's value with those of the eight round it: the highest of the nine. */
function withRound(own: Float32Array, cols: number, rows: number): Float32Array {
  const heights = new Float32Array(own);
  const within = (i: number, most: number) => Math.min(most - 1, Math.max(0, i));
  for (let i = 0; i < heights.length; i += 1) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    for (const [dc, dr] of ROUND) {
      const beside = own[within(r + dr, rows) * cols + within(c + dc, cols)] as number;
      if (beside > (heights[i] as number)) heights[i] = beside;
    }
  }
  return heights;
}

/** The eight blocks round a block. */
const ROUND = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
] as const;

/** The highest the field can stand within half a stretch of a spot: its block's; the edge's past it. */
export function highestAt(highest: ShadeHighest, field: ShadeField, at: GroundPoint): number {
  const span = field.stepM * highest.blockCells;
  const col = Math.min(highest.cols - 1, Math.max(0, Math.floor((at.east - field.west) / span)));
  const row = Math.min(highest.rows - 1, Math.max(0, Math.floor((at.north - field.south) / span)));
  return highest.heights[row * highest.cols + col] as number;
}

/** The top of the shade over a spot: a spot under it is in shade. */
export interface ShadeTop {
  /** How high the shade stands there, in metres on the datum. */
  readonly topM: number;
  /** How far toward the sun what casts it stands: its edge is softer the farther. 0: nothing casts. */
  readonly awayM: number;
}

/**
 * The shade's top over a spot for one sun: the highest any cell toward the sun stands less the
 * sun's rise over the way to it. The march goes a stretch at a time — out to the reach, to the
 * field's edge, or where even the highest cell could stand no higher — and reads each stretch
 * half a cell on. With `highest`, a stretch whose highest cell could not top what is found is
 * passed unread, as the scene's shader passes it: the answer is the same.
 */
export function shadeTopAt(
  field: ShadeField,
  at: GroundPoint,
  sun: SunWay,
  highest: ShadeHighest | null = null,
): ShadeTop {
  const { startM, cellShare, stretchReads, reachM } = SHADE_MARCH;
  const stride = field.stepM * cellShare;
  const stretch = stride * stretchReads;
  const spotAt = (d: number) => ({ east: at.east + sun.east * d, north: at.north + sun.north * d });
  let topM = Number.NEGATIVE_INFINITY;
  let awayM = 0;
  for (let from = startM; from <= reachM; from += stretch) {
    if (field.topM - from * sun.rise <= topM || !holds(field, spotAt(from))) break;
    const most =
      highest === null ? field.topM : highestAt(highest, field, spotAt(from + stretch / 2));
    if (most - from * sun.rise <= topM) continue;
    for (let read = 0; read < stretchReads; read += 1) {
      const d = from + (read + 0.5) * stride;
      const reached = between(field.casts, field, spotAt(d)) - d * sun.rise;
      if (reached > topM) {
        topM = reached;
        awayM = d;
      }
    }
  }
  return { topM, awayM };
}

/**
 * The sun's light on a spot `heightM` up under a shade's top, 0 dark to 1 lit: the share of the
 * sun's disc that stands clear of what casts — how far the sun's middle stands over the caster's
 * top as the spot sees them, against the sun's own width: half at the top itself.
 */
export function shadeLightOf(heightM: number, top: ShadeTop, rise: number): number {
  if (top.awayM === 0) return 1;
  const casterOverM = top.topM + top.awayM * rise - heightM;
  const clearRad = Math.atan(rise) - Math.atan2(casterOverM, top.awayM);
  return Math.min(1, Math.max(0, 0.5 + clearRad / (2 * SHADE_MARCH.sunHalfRad)));
}

/** The sun's light on a spot of the site at its own height. */
export function fieldLightAt(
  field: ShadeField,
  at: GroundPoint & { readonly height: number },
  sun: SunWay,
): number {
  return shadeLightOf(at.height, shadeTopAt(field, at, sun), sun.rise);
}

/**
 * The sun's light on a spot of the picture: caught where the map stands there — between its cells,
 * as what casts is read, so a slope never shades itself in stripes — and a little over it.
 */
export function pictureLightAt(field: ShadeField, at: GroundPoint, sun: SunWay): number {
  if (!holds(field, at)) return 1;
  const height = between(field.stands, field, at) + SHADE_MARCH.overM;
  return fieldLightAt(field, { ...at, height }, sun);
}
