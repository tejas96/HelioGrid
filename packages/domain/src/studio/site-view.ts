import type { StudioDocument } from './document';

import type { GroundPoint } from './ground';
import { LINE_UP_LIFT_MAX_M, LINE_UP_STEP_M, type SiteLineUp } from './site-data';

/**
 * LiDAR (`T-M05-002`, LiDAR made simple): Google's height map as a lit 3D scan in the studio's own
 * 3D view, with the person's drawn roofs on it. Look first: Photo or Heights, Sunlight over either,
 * one card (Sunlight, See-through, Scan height), the time bar; a tap on a roof opens the studio's
 * own roof sheet. This file holds the view's state and the map's line-up; the scan's maths is the
 * kernel's (`roof-buildings.ts`).
 */

export const LIDAR_LOOKS = ['heights', 'photo'] as const;
export type LidarLook = (typeof LIDAR_LOOKS)[number];

export interface LidarView {
  readonly on: boolean;
  readonly look: LidarLook;
  /** The year's sunlight over the look, on the roof tops. */
  readonly sunlight: boolean;
  /** How see-through the scan is: 0 solid, to `SEE_THROUGH_MAX`. */
  readonly seeThrough: number;
  /** The LiDAR card is open: Sunlight, See-through, Scan height and the key. */
  readonly card: boolean;
  /**
   * On a phone the open card comes up from the foot, in the time bar's place, and a tap on a roof
   * folds it for the roof's sheet; on a wide screen it stands at the top's end.
   */
  readonly cardAtFoot: boolean;
  /** The opening hint is gone: the person pressed the view once. */
  readonly tipGone: boolean;
  /** Where the place has no height data, a tap on the dimmed button says why until put away. */
  readonly why: boolean;
}

/** LiDAR as the studio opens: off, Photo first (R2), solid, the card folded. */
export const LIDAR_START: LidarView = {
  on: false,
  look: 'photo',
  sunlight: false,
  seeThrough: 0,
  card: false,
  cardAtFoot: false,
  tipGone: false,
  why: false,
};

/**
 * LiDAR holds the time strip open (board frame 13): on a wide screen, where the strip stands beside
 * the tools, it comes with LiDAR and goes with it. On a phone, where the strip has the foot alone,
 * LiDAR opens without it and its Sun tool opens it (frame 15).
 */
export const lidarHoldsStrip = (view: LidarView): boolean => view.on && !view.cardAtFoot;

/** The see-through slider's ends and step, as shares. */
export const SEE_THROUGH_MAX = 1;
export const SEE_THROUGH_STEP = 0.05;

export type LidarEvent =
  /** The LiDAR button: on, its card open on a wide screen and folded at a phone's foot; or off. */
  | { readonly kind: 'toggle'; readonly cardAtFoot: boolean }
  /** × in the head, or the top view: LiDAR is 3D only. */
  | { readonly kind: 'off' }
  | { readonly kind: 'look'; readonly look: LidarLook }
  | { readonly kind: 'sunlight'; readonly on: boolean }
  | { readonly kind: 'see_through'; readonly share: number }
  /** The card's button opens it; its fold, or a tap on a roof on a phone, folds it. */
  | { readonly kind: 'card'; readonly open: boolean }
  /** The screen's width changed: on a phone the card stands at the foot, else at the top's end. */
  | { readonly kind: 'card_place'; readonly atFoot: boolean }
  /** A tap on a roof opens its sheet: on a phone the card at the foot folds for it. */
  | { readonly kind: 'roof_tapped' }
  /** Esc, or the phone's back, once a roof's sheet is closed: the card folds first, then LiDAR goes off. */
  | { readonly kind: 'back' }
  /** The first press on the view: the opening hint goes. */
  | { readonly kind: 'pressed' }
  /** A tap on the dimmed button where the place has no height data: it says why, or stops. */
  | { readonly kind: 'why'; readonly shown: boolean };

type On<K extends LidarEvent['kind']> = (
  view: LidarView,
  event: Extract<LidarEvent, { kind: K }>,
) => LidarView;

const off = (view: LidarView): LidarView =>
  view.on || view.card ? { ...view, on: false, card: false } : view;

const ON: { readonly [K in LidarEvent['kind']]: On<K> } = {
  toggle: (view, event) =>
    view.on
      ? off(view)
      : { ...view, on: true, card: !event.cardAtFoot, cardAtFoot: event.cardAtFoot },
  off,
  look: (view, event) => (view.look === event.look ? view : { ...view, look: event.look }),
  sunlight: (view, event) => (view.sunlight === event.on ? view : { ...view, sunlight: event.on }),
  see_through: (view, event) => {
    const share = Math.min(SEE_THROUGH_MAX, Math.max(0, event.share));
    return share === view.seeThrough ? view : { ...view, seeThrough: share };
  },
  card: (view, event) =>
    !view.on || view.card === event.open ? view : { ...view, card: event.open },
  card_place: (view, event) =>
    view.cardAtFoot === event.atFoot ? view : { ...view, cardAtFoot: event.atFoot },
  roof_tapped: (view) => (view.card && view.cardAtFoot ? { ...view, card: false } : view),
  back: (view) => (view.card ? { ...view, card: false } : off(view)),
  pressed: (view) => (view.tipGone ? view : { ...view, tipGone: true }),
  why: (view, event) => (view.why === event.shown ? view : { ...view, why: event.shown }),
};

/** The view after one event; the same object when the event changes nothing. */
export function lidarViewAfter(view: LidarView, event: LidarEvent): LidarView {
  return (ON[event.kind] as On<typeof event.kind>)(view, event as never);
}

const NO_LINE_UP: SiteLineUp = { east: 0, north: 0, lift: 0 };
const toStep = (metres: number) => Math.round(metres / LINE_UP_STEP_M) * LINE_UP_STEP_M;
const clamp = (metres: number, max: number) => Math.max(-max, Math.min(max, toStep(metres)));

/**
 * The line-up in force: the person's, else the studio's own (`automatic`, from the straight-down
 * picture's edges), else none — the map where the data laid it.
 */
export function lineUpOf(
  document: StudioDocument,
  automatic: SiteLineUp | null = null,
): SiteLineUp {
  return document.site?.lineUp ?? automatic ?? NO_LINE_UP;
}

/** A point of the map where the person's line-up moved it. */
export function linedUp<P extends GroundPoint>(point: P, lineUp: SiteLineUp): P {
  return { ...point, east: point.east + lineUp.east, north: point.north + lineUp.north };
}

/** The map lifted or lowered to `lift` metres, kept to its 10 cm steps and its ±3 m. */
export function lineUpLifted(
  document: StudioDocument,
  lift: number,
  automatic: SiteLineUp | null = null,
): StudioDocument {
  const now = lineUpOf(document, automatic);
  return withLineUp(document, { ...now, lift: clamp(lift, LINE_UP_LIFT_MAX_M) }, automatic);
}

/**
 * The map moved `steps` 10 cm steps the way an arrow points on the screen — one for an arrow, ten
 * for Shift and an arrow key: `way` is that arrow's way on the ground, as the camera turns it, so
 * the arrows read right in any view.
 */
export function lineUpNudged(
  document: StudioDocument,
  way: GroundPoint,
  automatic: SiteLineUp | null = null,
  steps = 1,
): StudioDocument {
  const now = lineUpOf(document, automatic);
  const reach = Math.hypot(way.east, way.north) || 1;
  const by = steps * LINE_UP_STEP_M;
  return withLineUp(
    document,
    {
      ...now,
      east: toStep(now.east + (way.east / reach) * by),
      north: toStep(now.north + (way.north / reach) * by),
    },
    automatic,
  );
}

/**
 * The map dragged on the 3D or the photo in 2D: moved to `east`, `north` metres, kept to its 10 cm
 * steps; its height stays.
 */
export function lineUpDragged(
  document: StudioDocument,
  to: GroundPoint,
  automatic: SiteLineUp | null = null,
): StudioDocument {
  const now = lineUpOf(document, automatic);
  return withLineUp(
    document,
    {
      ...now,
      east: toStep(to.east),
      north: toStep(to.north),
    },
    automatic,
  );
}

/** Back to automatic: the person's line-up goes. */
export function lineUpCleared(document: StudioDocument): StudioDocument {
  if (document.site?.lineUp === undefined) return document;
  const { lineUp: _gone, ...site } = document.site;
  return { ...document, site };
}

/** A line-up back where the studio lays the map by itself is no line-up of the person's. */
function withLineUp(
  document: StudioDocument,
  lineUp: SiteLineUp,
  automatic: SiteLineUp | null,
): StudioDocument {
  const own = automatic ?? NO_LINE_UP;
  const near = (a: number, b: number) => Math.abs(a - b) < LINE_UP_STEP_M / 2;
  const still =
    near(lineUp.east, own.east) && near(lineUp.north, own.north) && near(lineUp.lift, own.lift);
  if (still) return lineUpCleared(document);
  const was = document.site?.lineUp;
  const same =
    was !== undefined &&
    near(was.east, lineUp.east) &&
    near(was.north, lineUp.north) &&
    near(was.lift, lineUp.lift);
  return same ? document : { ...document, site: { ...document.site, lineUp } };
}

/** The key's two ends: the low and the high of the map near the roofs, in metres above the ground. */
export function heightKeyOf(heights: readonly number[]): { lowM: number; highM: number } | null {
  const known = heights.filter((h) => Number.isFinite(h)).sort((a, b) => a - b);
  if (known.length === 0) return null;
  const at = (share: number) => known[Math.round(share * (known.length - 1))] as number;
  // The lowest twentieth and the highest hundredth are left out: a pit, a mast.
  const lowM = Math.max(0, Math.floor(at(KEY_LOW_SHARE)));
  const highM = Math.max(lowM + 1, Math.ceil(at(KEY_HIGH_SHARE)));
  return { lowM, highM };
}

const KEY_LOW_SHARE = 0.05;
const KEY_HIGH_SHARE = 0.99;
