'use client';
import type { GroundBox, StudioView } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone carries out its own poses; the phone opens the studio in its web view
import { sunViewOf, VIEW_TILT_3D, VIEW_TILT_LOWEST } from '@heliogrid/domain';
import CameraControlsImpl from 'camera-controls';
import { MathUtils } from 'three';
import { fieldOfView, looksDown, seenPerMetre } from './camera-limits';

/**
 * The studio camera's poses (`T-M05-002a`): the tilt and turn of each view, which hand does what in
 * it, and how far the camera stands to frame the ground it is asked to.
 */

const { ACTION } = CameraControlsImpl;
const RADIANS = MathUtils.DEG2RAD;
/** The ground a view frames around the pin where there is no picture to show at its own sharpness. */
const FRAME_RADIUS_M = 13;
/** How far round from the south the 3D view looks (its tilt is `VIEW_TILT_3D`). */
const TURN_3D_DEGREES = 18;
const TURN_3D = TURN_3D_DEGREES * RADIANS;

export type { GroundBox };

/** What the camera frames: a ground box, looked at `upM` above the ground (the open roof's top). */
export interface SceneFit extends GroundBox {
  readonly upM?: number;
  /** The Objects step: the camera comes nearer, the aim up to the roof's top (`T-M05-003`). */
  readonly near?: boolean;
  /**
   * The Panels step's part at the foot: the roofs fill the room over it, each of their sides against
   * its own, because the picker and the card leave a low, wide room.
   */
  readonly close?: boolean;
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

/**
 * The camera's pose for each view: its tilt from straight down and its compass turn.
 */
export const POSE: Record<StudioView, { readonly tilt: number; readonly turn: number }> = {
  top: { tilt: 0, turn: 0 },
  '3d': { tilt: VIEW_TILT_3D, turn: TURN_3D },
};

/**
 * Which hand does what in a view. The top view is a map: a drag pans and nothing tilts. In 3D a
 * drag turns and tilts the camera; on a phone two fingers pinch to zoom and drag to move the
 * view, as on every map — a view that only three fingers could move was one a person could not
 * move (`T-M05-002`). Two fingers up or down together tilt it, and Space + drag moves it on a
 * desktop (`use-camera-hands.ts`).
 */
export function bindHands(rig: CameraControlsImpl, top: boolean): void {
  rig.mouseButtons.left = top ? ACTION.TRUCK : ACTION.ROTATE;
  rig.mouseButtons.right = ACTION.TRUCK;
  rig.mouseButtons.wheel = ACTION.DOLLY;
  rig.touches.one = top ? ACTION.TOUCH_TRUCK : ACTION.TOUCH_ROTATE;
  rig.touches.two = top ? ACTION.TOUCH_DOLLY_ROTATE : ACTION.TOUCH_DOLLY_TRUCK;
  rig.touches.three = ACTION.TOUCH_TRUCK;
  rig.minPolarAngle = 0;
  rig.maxPolarAngle = top ? 0 : VIEW_TILT_LOWEST;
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
 * The room round roofs that fill a low room, as a share of their size: from above, and seen from the side,
 * where the near edge of a lower roof shows larger and lower than the top one's.
 */
const FIT_ROOM_CLOSE = 1.1;
const FIT_ROOM_TILTED = 1.2;
/** A card taller than usual never sends the camera past the least useful view: this much room counts. */
const CLOSE_ROOM_PX = 180;

/**
 * How far the camera stands for the roofs to fill the room the bars leave free (`SceneFit.close`),
 * turned by `turn` from north up and tilted by `tilt`: tilted, the ground's depth shows shorter.
 */
export function closeDistance(
  size: { readonly width: number; readonly height: number },
  free: { readonly top: number; readonly bottom: number; readonly start: number },
  fit: GroundBox,
  turn: number,
  tilt: number,
): number {
  const [east, north] = [fit.east - fit.west, fit.north - fit.south];
  const [c, s] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
  const across = east * c + north * s;
  const deep = (east * s + north * c) * Math.cos(tilt);
  const freeHeight = Math.max(CLOSE_ROOM_PX, size.height - free.top - free.bottom);
  const freeWidth = Math.max(CLOSE_ROOM_PX, size.width - free.start);
  const perMetre = Math.max(deep / freeHeight, across / freeWidth);
  // Straight down the camera still says the least of a tilt.
  const room = looksDown(tilt) ? FIT_ROOM_CLOSE : FIT_ROOM_TILTED;
  const shown = (perMetre * size.height * room) / 2;
  return shown / Math.tan((fieldOfView() / 2) * RADIANS);
}

/** Where the day's path stands, which the sun's view frames. */
export interface SunFrame {
  readonly east: number;
  readonly north: number;
  /** The roofs' top, in the Panels step, whose panels are looked at; `null`: the whole house, from the ground. */
  readonly roofsUpM: number | null;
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
    upM: frame.roofsUpM ?? 0,
    onRoofs: frame.roofsUpM !== null,
    upright: size.height > size.width,
    holdM: frame.holdM,
    noon: {
      azimuthDegrees: frame.noonAzimuthDegrees,
      elevationDegrees: frame.noonElevationDegrees,
    },
    spread: seenPerMetre(size, free),
    clear,
  });
}
