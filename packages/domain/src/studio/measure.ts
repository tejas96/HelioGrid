import type { GroundPoint } from './ground';
import { between, nearestOnSegment, roofArea } from './roof-shape';
import type { SnapTargets } from './roof-snap';

/**
 * Measure (owner 2026-12-11, board B, the slim pill): the studio's one way to measure, in every
 * step and view — a path of taps with each side's length, a closed shape's area and perimeter, and
 * between two points at different heights the rise, the flat distance and the length along the
 * line. It only looks: nothing here is ever saved or an Undo step of the design.
 */

/** A point Measure was tapped at: on the ground, at the height of what it landed on. */
export type MeasurePoint = GroundPoint & { readonly upM: number };

export interface MeasureState {
  /** Measure is the job in hand. */
  readonly on: boolean;
  readonly points: readonly MeasurePoint[];
  /** The first point was tapped again: the path is a shape, with an area. */
  readonly closed: boolean;
  /** The point a press holds, to drag it; `null` with none. */
  readonly held: number | null;
}

export const MEASURE_START: MeasureState = { on: false, points: [], closed: false, held: null };

/** A shape needs three corners before a tap on the first one closes it. */
export const MEASURE_CLOSE_MIN = 3;

export type MeasureEvent =
  | { readonly type: 'start' }
  | { readonly type: 'stop' }
  /** A tap: the next point, or — on the first point of three or more — the shape closed. */
  | { readonly type: 'add'; readonly at: MeasurePoint }
  | { readonly type: 'close' }
  | { readonly type: 'hold'; readonly index: number | null }
  | { readonly type: 'move'; readonly at: MeasurePoint }
  /** The last point goes; a closed shape opens again first. */
  | { readonly type: 'undo' }
  | { readonly type: 'clear' };

type Step<K extends MeasureEvent['type']> = (
  state: MeasureState,
  event: Extract<MeasureEvent, { readonly type: K }>,
) => MeasureState;

/** Each event's step, on its own: the same state when nothing changes. */
const STEPS: { readonly [K in MeasureEvent['type']]: Step<K> } = {
  start: (state) => (state.on ? state : { ...MEASURE_START, on: true }),
  stop: (state) => (state.on ? MEASURE_START : state),
  add: (state, event) =>
    !state.on || state.closed ? state : { ...state, points: [...state.points, event.at] },
  close: (state) =>
    state.on && !state.closed && state.points.length >= MEASURE_CLOSE_MIN
      ? { ...state, closed: true }
      : state,
  hold: (state, event) =>
    state.held === event.index || (event.index !== null && state.points[event.index] === undefined)
      ? state
      : { ...state, held: event.index },
  move: (state, event) => {
    const { held } = state;
    return held === null
      ? state
      : { ...state, points: state.points.map((p, i) => (i === held ? event.at : p)) };
  },
  undo: (state) => {
    if (state.closed) return { ...state, closed: false };
    return state.points.length === 0
      ? state
      : { ...state, points: state.points.slice(0, -1), held: null };
  },
  clear: (state) =>
    state.points.length === 0 && !state.closed
      ? state
      : { ...state, points: [], closed: false, held: null },
};

/** The state after one event; the same state when nothing changes. */
export function measureAfter(state: MeasureState, event: MeasureEvent): MeasureState {
  return (STEPS[event.type] as Step<MeasureEvent['type']>)(state, event);
}

/**
 * The next step, said once above the pill: the first point; the next; the next, or the first to
 * close the shape; drag a point to change the closed shape.
 */
export type MeasureHint = 'first' | 'next' | 'close' | 'drag';

/** What the hint asks of the points as they stand. */
export function measureHintOf(state: Pick<MeasureState, 'points' | 'closed'>): MeasureHint {
  if (state.closed) return 'drag';
  if (state.points.length === 0) return 'first';
  return state.points.length >= MEASURE_CLOSE_MIN ? 'close' : 'next';
}

/** One side of the path: from point `from` to the next, flat on the ground and along the line. */
export interface MeasureSide {
  readonly from: number;
  readonly to: number;
  readonly flatM: number;
  readonly alongM: number;
}

/** What a measure says: each side, and the figures the pill reads. */
export interface MeasureFigures {
  readonly sides: readonly MeasureSide[];
  /** The path's length: along the line (in 3D a slope is longer than its plan). */
  readonly lengthM: number;
  /** A closed shape: its area seen from above, and its perimeter. */
  readonly areaM2: number | null;
  readonly perimeterM: number | null;
  /**
   * Two points at different heights: how much higher the one is, and the flat distance between
   * them; `null` with any other count, or two points level with each other.
   */
  readonly rise: { readonly riseM: number; readonly flatM: number; readonly alongM: number } | null;
}

/** Below this, two points are level: a roof's own unevenness, not a height to read. */
export const MEASURE_LEVEL_M = 0.3;

const sideOf = (points: readonly MeasurePoint[], from: number, to: number): MeasureSide => {
  const a = points[from] as MeasurePoint;
  const b = points[to] as MeasurePoint;
  const flatM = between(a, b);
  return { from, to, flatM, alongM: Math.hypot(flatM, b.upM - a.upM) };
};

/** The figures of the points as they stand. */
export function measureFiguresOf(state: Pick<MeasureState, 'points' | 'closed'>): MeasureFigures {
  const { points, closed } = state;
  const sides = points.slice(1).map((_, i) => sideOf(points, i, i + 1));
  if (closed) sides.push(sideOf(points, points.length - 1, 0));
  const lengthM = sides.reduce((sum, side) => sum + side.alongM, 0);
  const [a, b] = points;
  const rise =
    !closed &&
    points.length === 2 &&
    a !== undefined &&
    b !== undefined &&
    Math.abs(b.upM - a.upM) >= MEASURE_LEVEL_M
      ? {
          riseM: Math.abs(b.upM - a.upM),
          flatM: between(a, b),
          alongM: Math.hypot(between(a, b), b.upM - a.upM),
        }
      : null;
  return {
    sides,
    lengthM,
    areaM2: closed ? roofArea(points) : null,
    perimeterM: closed ? lengthM : null,
    rise,
  };
}

/** What a measure's next tap lands on: a roof's corner, else a point on one of its edges. */
export type MeasureSnap = 'corner' | 'edge' | null;

/**
 * Pulls a measure point onto a roof's corner within `reachM`, else onto the nearest point of one of
 * its edges, so a roof's sides measure exactly; with neither near, the point stays where it is.
 */
export function measureSnapOf(
  at: GroundPoint,
  targets: SnapTargets,
  reachM: number,
): { readonly at: GroundPoint; readonly snap: MeasureSnap } {
  let best: GroundPoint | null = null;
  let bestM = reachM;
  for (const corner of targets.corners) {
    const off = between(at, corner.at);
    if (off <= bestM) {
      bestM = off;
      best = corner.at;
    }
  }
  if (best !== null) return { at: best, snap: 'corner' };
  for (const edge of targets.edges) {
    const on = nearestOnSegment(at, edge.from, edge.to);
    const off = between(at, on);
    if (off <= bestM) {
      bestM = off;
      best = on;
    }
  }
  return best === null ? { at, snap: null } : { at: best, snap: 'edge' };
}
