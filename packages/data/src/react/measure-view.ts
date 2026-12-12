import type {
  MeasureFigures,
  MeasureHint,
  MeasurePoint,
  MeasureSnap,
  SightAt,
} from '@heliogrid/domain';
import type { PointerScale } from './roof-step-view';

/**
 * Measure as the screen shows it (owner 2026-12-11, board B): the studio's one Measure, in every
 * step and view. It only looks: nothing here is saved, and none of it is an Undo step of the design.
 * Steady through a drag: what a drag moves is `MeasureDrawn`'s.
 */
export interface MeasureScreen {
  /** Measure is the job in hand. */
  readonly on: boolean;
  /** How many points are down. */
  readonly count: number;
  readonly closed: boolean;
  /** What the hint above the pill asks next. */
  readonly hint: MeasureHint;
  readonly moves: MeasureMoves;
}

/**
 * What the scene draws of Measure; it moves with the pointer (`STUDIO_MOVE_FIELDS.measure`). The
 * top view lies flat: its points stand on the plan, and its figures read the plan.
 */
export interface MeasureDrawn {
  readonly points: readonly MeasurePoint[];
  /** What the points read: each side, and the pill's figures; a drag moves them. */
  readonly figures: MeasureFigures;
  readonly closed: boolean;
  /** A tap on the first point closes the shape now. */
  readonly closable: boolean;
  /** Where the next tap would land, while a mouse aims; `null` on a finger and with none. */
  readonly hover: MeasurePoint | null;
  /** The path's length with the line to `hover`; `null` with no live line. */
  readonly liveM: number | null;
  /** What the point in hand (aimed or dragged) is pulled to. */
  readonly snap: MeasureSnap;
  /** The point a press holds; `null` with none. */
  readonly held: number | null;
}

export interface MeasureMoves {
  /** The Measure tool: on, the other jobs and panels closing for it; or off. */
  readonly toggle: () => void;
  readonly stop: () => void;
  /** A tap: the next point, or the shape closed on its first point. `true` when Measure used it. */
  readonly tapAt: (sight: SightAt, scale: PointerScale) => boolean;
  /** A mouse aims: where the next point would land, for the live line; `null` leaves it. */
  readonly hoverAt: (sight: SightAt | null, scale: PointerScale) => void;
  /** A press on a point takes hold of it, to drag: `true` when it did. */
  readonly grab: (sight: SightAt, scale: PointerScale) => boolean;
  readonly dragTo: (sight: SightAt, scale: PointerScale) => void;
  readonly drop: () => void;
  /** The last point goes; a closed shape opens again first. */
  readonly undo: () => void;
  readonly clear: () => void;
}
