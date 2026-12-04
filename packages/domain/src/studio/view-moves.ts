import type { GroundPoint } from './ground';
import type { ScreenPoint } from './screen-shapes';

/**
 * The studio camera's own moves (`T-M05-002`): what a wheel asks of it, how far one wheel step
 * takes it, where it looks after a zoom at the pointer, and the view it has when the time strip
 * closes. Pure numbers: the screen's camera carries them out.
 */

/**
 * The tilt a side view and the sun's view open at, from straight down, in radians: the roofs and
 * the ground round them, the picture not yet a thin band under the sky.
 */
export const VIEW_TILT_MAX = (70 * Math.PI) / 180;

/**
 * The one tilt limit every 3D view keeps (A9), from straight down, in radians: plain 3D, LiDAR, a
 * side view and the sun's view alike. Near level, so a person can look at the house from the
 * front, as from the ground (owner); the haze takes the far ground, which lies flat there.
 */
export const VIEW_TILT_LOWEST = (85 * Math.PI) / 180;

/** A tilt this much lower than a frame's, in radians, is too small to see: the frame still holds. */
const FRAME_TILT_GRACE = 0.005;

/**
 * Whether the distance a view was flown to still holds as the camera's farthest: while it looks no
 * lower than it did, and never below the tilt the views open at (`VIEW_TILT_MAX`) — a frame flown
 * at the person's own low tilt (a sheet closed, the sun view left) is worked out from straight
 * down. Tilted nearer level, the camera would stand off the picture's edge and the bare ground
 * under it would show, so the picture's own limit rules again.
 */
export function frameHoldsAt(tilt: number, framedTilt: number): boolean {
  return tilt <= Math.min(framedTilt, VIEW_TILT_MAX) + FRAME_TILT_GRACE;
}

/** The 3D view's own tilt from straight down, in radians: the roofs and their walls, the street round them. */
export const VIEW_TILT_3D = (46 * Math.PI) / 180;

/** What a wheel event asks of the map. */
export type WheelReading = 'zoom' | 'pan';

/**
 * A wheel zooms the map: a mouse wheel, a smooth wheel and a two-finger swipe up or down alike,
 * whatever step the device, the display's scale or the page's zoom makes of it — a step is never
 * read for what kind of device sent it. Only a swipe that goes more sideways than up or down
 * moves the map.
 */
export function wheelReading(step: {
  readonly deltaX: number;
  readonly deltaY: number;
}): WheelReading {
  return Math.abs(step.deltaX) > Math.abs(step.deltaY) ? 'pan' : 'zoom';
}

/** One whole wheel step moves the camera this many times nearer or farther. */
const WHEEL_STEP = 1.15;
/**
 * The pixels of one whole step. A mouse wheel's click is this or more on every system (a line or
 * two on a Mac is less, and moves its share); one event never moves more than a whole step, so a
 * device that sends one large jump cannot throw the view.
 */
const WHEEL_STEP_PX = 40;

/** A wheel that reports lines sends this many for one whole step. */
const WHEEL_STEP_LINES = 3;

/** What a wheel's step is counted in: pixels, as most are; else lines or pages. */
export type WheelUnit = 'pixel' | 'line' | 'page';

const WHEEL_STEP_OF: Record<WheelUnit, number> = {
  pixel: WHEEL_STEP_PX,
  line: WHEEL_STEP_LINES,
  page: 1,
};

/**
 * How many times farther the camera stands after a wheel moved `deltaY` of its unit: over 1 goes
 * out (the wheel down), under 1 comes in. Small steps add up — a swipe zooms smoothly — and one
 * event is at most one whole step.
 */
export function wheelZoomFactor(deltaY: number, unit: WheelUnit = 'pixel'): number {
  const share = Math.max(-1, Math.min(1, deltaY / WHEEL_STEP_OF[unit]));
  return share === 0 ? 1 : WHEEL_STEP ** share;
}

/** Where the camera looks, and how far it stands from there. */
export interface ViewStand {
  readonly target: GroundPoint;
  readonly distance: number;
}

/**
 * A pointer on ground farther from the point looked at than this many camera distances is on the
 * horizon of a tilted view: a zoom about it would throw the view across the site.
 */
const ABOUT_REACH = 2;

/**
 * The view after a zoom by `factor` about a point of the ground — the point under the pointer,
 * which stays under it: the camera stands `factor` times as far, inside its limits, and the point
 * it looks at moves toward or away from `about` by the same share. With no ground under the
 * pointer (`null`: the sky), or ground at the horizon, it zooms about the point looked at. At a
 * limit already, the same view.
 */
export function zoomAbout<View extends ViewStand>(
  view: View,
  about: GroundPoint | null,
  factor: number,
  limits: { readonly nearest: number; readonly farthest: number },
): View {
  const distance = Math.min(limits.farthest, Math.max(limits.nearest, view.distance * factor));
  const share = distance / view.distance;
  if (share === 1) return view;
  const reach =
    about === null ? 0 : Math.hypot(about.east - view.target.east, about.north - view.target.north);
  const at = about !== null && reach <= ABOUT_REACH * view.distance ? about : view.target;
  return {
    ...view,
    distance,
    target: {
      east: at.east + (view.target.east - at.east) * share,
      north: at.north + (view.target.north - at.north) * share,
    },
  };
}

/** Which end of its zoom the camera stands at: there, that way's button goes grey. */
export interface ZoomEnds {
  readonly nearest: boolean;
  readonly farthest: boolean;
}

/**
 * Whether the camera stands at the nearest or the farthest its limits allow (A8), counting a
 * camera settling within a hair (`SAME_SHARE`) of a limit as at it: Zoom in and Zoom out then go
 * grey, and say why, rather than do nothing.
 */
export function zoomEndsOf(
  distance: number,
  limits: { readonly nearest: number; readonly farthest: number },
): ZoomEnds {
  return {
    nearest: distance <= limits.nearest * (1 + SAME_SHARE),
    farthest: distance >= limits.farthest * (1 - SAME_SHARE),
  };
}

/** A whole view of the camera: where it looks, from how far, at what tilt and turn (radians). */
export interface ViewPose extends ViewStand {
  readonly tilt: number;
  readonly turn: number;
}

/** A view within this share of its distance, and this angle, of another is the same view settled. */
const SAME_SHARE = 0.01;
const SAME_ANGLE = 0.01;

function sameView(a: ViewPose, b: ViewPose): boolean {
  const room = SAME_SHARE * Math.max(a.distance, b.distance);
  return (
    Math.abs(a.distance - b.distance) <= room &&
    Math.hypot(a.target.east - b.target.east, a.target.north - b.target.north) <= room &&
    Math.abs(a.tilt - b.tilt) <= SAME_ANGLE &&
    Math.abs(a.turn - b.turn) <= SAME_ANGLE
  );
}

/**
 * The view the camera has when the time strip closes. Opening the bar flew it to the sun's view
 * (`sun`): where the person left that view alone, they get back the view they had (`before`);
 * where they turned, moved or zoomed it, the view stays theirs, as it is (`now`).
 */
export function viewAfterSun(before: ViewPose | null, sun: ViewPose, now: ViewPose): ViewPose {
  return before !== null && sameView(sun, now) ? before : now;
}

/** What the studio knows of a view as it loads: which view, the bars measured, the picture in. */
export interface ViewLoad<View> {
  readonly view: View;
  readonly measured: boolean;
  readonly pictured: boolean;
}

/**
 * How the camera meets a view (A6 c): the first view is set at once; a view picked is flown to;
 * the bars first measured or the picture first in fit the view once more — only while the person
 * has not moved it since it was posed. Loading never moves a view the person moved.
 */
export type ViewMeeting = 'set' | 'fly' | 'fit' | 'keep';

export function viewMeeting<View>(
  was: ViewLoad<View> | null,
  now: ViewLoad<View>,
  personMoved: boolean,
): ViewMeeting {
  if (was === null) return 'set';
  if (was.view !== now.view) return 'fly';
  const arrived = (now.measured && !was.measured) || (now.pictured && !was.pictured);
  return arrived && !personMoved ? 'fit' : 'keep';
}

/** Two fingers on the screen. */
export interface TwoFingers {
  readonly a: ScreenPoint;
  readonly b: ScreenPoint;
}

/** What two fingers ask of the 3D view: a tilt, the map's own pinch, twist and move, or not yet. */
export type TwoFingerReading = 'tilt' | 'map' | 'undecided';

/** A finger moves this far, in CSS pixels, before the gesture is read: under it is a finger's jitter. */
const DECIDE_PX = 10;
/** A tilt goes up or down at least this many times as far as it goes sideways, each finger. */
const UPRIGHT = 2;
/** A tilt's two fingers go together: the shorter move at least this share of the longer. */
const TOGETHER = 0.5;

/**
 * What two fingers ask of the 3D view (A3), read once they have moved past a jitter: both up or
 * both down together, each more up-down than sideways, is a tilt, as on every map; anything else
 * — apart or together, a twist, a move — is the map's own pinch, twist and move.
 */
export function twoFingerReading(start: TwoFingers, now: TwoFingers): TwoFingerReading {
  const a = { x: now.a.x - start.a.x, y: now.a.y - start.a.y };
  const b = { x: now.b.x - start.b.x, y: now.b.y - start.b.y };
  if (Math.max(Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)) < DECIDE_PX) return 'undecided';
  const upright =
    Math.abs(a.y) >= UPRIGHT * Math.abs(a.x) && Math.abs(b.y) >= UPRIGHT * Math.abs(b.x);
  const together =
    a.y * b.y > 0 &&
    Math.min(Math.abs(a.y), Math.abs(b.y)) >= TOGETHER * Math.max(Math.abs(a.y), Math.abs(b.y));
  return upright && together ? 'tilt' : 'map';
}

/**
 * How far two fingers moved `dy` CSS pixels down a screen `height` tall tilt the 3D view, in
 * radians: up a whole screen is a quarter turn toward the horizon; down turns toward straight down.
 */
export function twoFingerTilt(dy: number, height: number): number {
  return height > 0 ? (-dy / height) * (Math.PI / 2) : 0;
}
