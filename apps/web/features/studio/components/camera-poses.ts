'use client';
import type { GroundBox, StudioView } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone carries out its own poses; the phone opens the studio in its web view
import { sunViewOf } from '@heliogrid/domain';
import CameraControlsImpl from 'camera-controls';
import { MathUtils } from 'three';
import { fieldOfView, seenPerMetre } from './camera-limits';

/**
 * The studio camera's poses (`T-M05-002a`): the tilt and turn of each view, which hand does what in
 * it, and how far the camera stands to frame the ground it is asked to.
 */

const { ACTION } = CameraControlsImpl;
const RADIANS = MathUtils.DEG2RAD;
/** The ground a view frames around the pin where there is no picture to show at its own sharpness. */
const FRAME_RADIUS_M = 13;
/** The 3D view's tilt from straight down, and how far round from the south it looks. */
const TILT_3D_DEGREES = 46;
const TILT_3D = TILT_3D_DEGREES * RADIANS;
const TURN_3D_DEGREES = 18;
const TURN_3D = TURN_3D_DEGREES * RADIANS;
const TILT_SIDE_DEGREES = 78;
const TILT_SIDE = TILT_SIDE_DEGREES * RADIANS;
const TILT_MAX_DEGREES = 85;
const TILT_MAX = TILT_MAX_DEGREES * RADIANS;

export type { GroundBox };

/** What the camera frames: a ground box, looked at `upM` above the ground (the open roof's top). */
export interface SceneFit extends GroundBox {
  readonly upM?: number;
}

/** Where the camera looks for a frame: the box's middle, `upM` above the ground; the pin with none. */
export function fitMiddle(fit: SceneFit | null) {
  if (fit === null) return { east: 0, north: 0, upM: 0 };
  return { east: (fit.west + fit.east) / 2, north: (fit.south + fit.north) / 2, upM: fit.upM ?? 0 };
}

/** The room round the framed roofs, as a share of their size. */
const FIT_ROOM = 2;

/** The ground the view frames round a box of roofs: half its longer side, with room round it. */
export function fitSpread(fit: GroundBox): number {
  return (Math.max(fit.east - fit.west, fit.north - fit.south) / 2) * FIT_ROOM;
}

/** The least room round the roofs, as a share of their size, from as far as the camera may stand. */
const FIT_ROOM_LEAST = 1.15;

/**
 * The ground the camera's farthest stand frames round a box of roofs: every roof whole, with a
 * little room. The picture fills the view where it can; roofs that lie wider than its sharp
 * ground are still all shown, with the picture's edge in sight.
 */
export function fitSpreadLeast(fit: GroundBox): number {
  return (Math.max(fit.east - fit.west, fit.north - fit.south) / 2) * FIT_ROOM_LEAST;
}

/** The camera's pose for each view: its tilt from straight down and its compass turn. */
export const POSE: Record<StudioView, { readonly tilt: number; readonly turn: number }> = {
  top: { tilt: 0, turn: 0 },
  '3d': { tilt: TILT_3D, turn: TURN_3D },
  north: { tilt: TILT_SIDE, turn: Math.PI },
  east: { tilt: TILT_SIDE, turn: Math.PI / 2 },
  south: { tilt: TILT_SIDE, turn: 0 },
  west: { tilt: TILT_SIDE, turn: -Math.PI / 2 },
};

/**
 * Which hand does what in a view. The top view is a map: a drag pans and nothing tilts. In 3D a
 * drag turns and tilts the camera; on a phone two fingers pinch to zoom and drag to move the
 * view, as on every map — a view that only three fingers could move was one a person could not
 * move (`T-M05-002`).
 */
export function bindHands(rig: CameraControlsImpl, top: boolean): void {
  rig.mouseButtons.left = top ? ACTION.TRUCK : ACTION.ROTATE;
  rig.mouseButtons.right = ACTION.TRUCK;
  rig.mouseButtons.wheel = ACTION.DOLLY;
  rig.touches.one = top ? ACTION.TOUCH_TRUCK : ACTION.TOUCH_ROTATE;
  rig.touches.two = top ? ACTION.TOUCH_DOLLY_ROTATE : ACTION.TOUCH_DOLLY_TRUCK;
  rig.touches.three = ACTION.TOUCH_TRUCK;
  rig.minPolarAngle = 0;
  rig.maxPolarAngle = top ? 0 : TILT_MAX;
  rig.azimuthRotateSpeed = top ? 0 : 1;
}

/** How far the camera stands to frame `radius` metres of ground in the room between the bars. */
export function fitDistance(
  size: { readonly width: number; readonly height: number },
  free: { readonly top: number; readonly bottom: number },
  radius: number = FRAME_RADIUS_M,
): number {
  const freeHeight = Math.max(1, size.height - free.top - free.bottom);
  const freeWidth = Math.max(1, size.width);
  const reach = radius / Math.tan((fieldOfView() / 2) * RADIANS);
  return Math.max(reach / (freeHeight / size.height), reach / (freeWidth / size.height));
}

/**
 * LiDAR's steepest tilt from straight down: lower, the scan's walls stand across the view and the
 * dark stage fills the rest of it.
 */
const LIDAR_TILT_MAX_DEGREES = 60;
export const LIDAR_TILT_MAX = LIDAR_TILT_MAX_DEGREES * RADIANS;

/**
 * The tilt a pose flies to: the view's own when it turns to it, else the person's; under LiDAR
 * never past the tilt its scan reads at.
 */
export function poseTilt(to: StudioView, lidar: boolean, turn: boolean, now: number): number {
  const capped = lidar && to !== 'top';
  if (turn) return capped ? Math.min(POSE[to].tilt, LIDAR_TILT_MAX) : POSE[to].tilt;
  return capped ? Math.min(now, LIDAR_TILT_MAX) : now;
}

/** Where the day's path stands, which the sun's view frames. */
export interface SunFrame {
  readonly east: number;
  readonly north: number;
  /** The ground each way from the middle the sun's view holds (`sunHoldOf`). */
  readonly holdM: number;
  /** The noon sun's compass bearing and height, in degrees. */
  readonly noonAzimuthDegrees: number;
  readonly noonElevationDegrees: number;
}

/** The most room the sun's view gives a small house: a street's width round it. */
const SUN_HOLD_M = 30;

/**
 * The ground the sun's view holds round the roofs: every roof whole, and a small house a street's
 * width of room round it for its shadows; before a roof, a street round the pin.
 */
export function sunHoldOf(fit: GroundBox | null): number {
  if (fit === null) return SUN_HOLD_M;
  return Math.max(fitSpreadLeast(fit), Math.min(fitSpread(fit), SUN_HOLD_M));
}

/**
 * The sun's view (`T-M05-002`, A7 and B6): its pose — how far off, the point it looks at, its tilt
 * and its turn — and the day's path's radius drawn for it, worked by `domain` for this window.
 */
export function sunViewIn(
  frame: SunFrame,
  size: { readonly width: number; readonly height: number },
  free: { readonly top: number; readonly bottom: number },
  clear: GroundBox | null,
) {
  return sunViewOf({
    middle: { east: frame.east, north: frame.north },
    upM: 0,
    holdM: frame.holdM,
    noon: {
      azimuthDegrees: frame.noonAzimuthDegrees,
      elevationDegrees: frame.noonElevationDegrees,
    },
    spread: seenPerMetre(size, free),
    clear,
  });
}
