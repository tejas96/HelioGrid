'use client';
import type { GroundBox } from '@heliogrid/domain';
import type CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useRef } from 'react';
import { type Camera, Plane, Raycaster, Vector2, Vector3 } from 'three';

/** A new roof is kept this far inside the free part of the screen, in CSS pixels. */
const REVEAL_ROOM_PX = 24;
export const revealRoomPx = (): number => REVEAL_ROOM_PX;

/** What a close asks the camera to keep in view: the new roof's box, at its height. */
export interface Reveal {
  readonly on: object;
  readonly box: GroundBox;
  readonly upM: number;
  /**
   * More room the box keeps clear of, read as the camera moves: the tool columns at each side, and
   * a bar that stands over the box. None by default.
   */
  readonly room?: () => RevealRoom;
}

/** The room a reveal keeps clear at the screen's sides, at its foot and over the box, in CSS pixels. */
export interface RevealRoom {
  readonly left: number;
  readonly right: number;
  /** A panel at the foot the bars' own room does not count, from the screen's bottom. */
  readonly under: number;
  readonly over: number;
}

const ray = new Raycaster();

function groundAt(camera: Camera, size: Size, x: number, y: number, upM: number): Vector3 | null {
  const ndc = new Vector2((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -upM), new Vector3());
}

interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * How far to move the camera's target so the new roof shows whole in the free part of the screen,
 * by the smallest move (`T-M05-002`, A10): nothing where it shows already; `null` where it cannot fit
 * at this zoom, and the view must go out to frame it.
 */
export function revealShift(
  camera: Camera,
  size: Size,
  free: { readonly top: number; readonly bottom: number },
  reveal: Reveal,
): Vector3 | null {
  const { box, upM } = reveal;
  const corners = [
    [box.west, box.south],
    [box.east, box.south],
    [box.east, box.north],
    [box.west, box.north],
  ].map(([east = 0, north = 0]) => new Vector3(east, upM, -north).project(camera));
  const xs = corners.map((at) => ((at.x + 1) / 2) * size.width);
  const ys = corners.map((at) => ((1 - at.y) / 2) * size.height);
  const more = reveal.room?.() ?? { left: 0, right: 0, under: 0, over: 0 };
  const left = more.left + REVEAL_ROOM_PX;
  const right = size.width - more.right - REVEAL_ROOM_PX;
  const top = free.top + more.over + REVEAL_ROOM_PX;
  const bottom = size.height - Math.max(free.bottom, more.under) - REVEAL_ROOM_PX;
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  if (maxX - minX > right - left || maxY - minY > bottom - top) return null;
  const sx = minX < left ? minX - left : maxX > right ? maxX - right : 0;
  const sy = minY < top ? minY - top : maxY > bottom ? maxY - bottom : 0;
  if (sx === 0 && sy === 0) return new Vector3();
  const middle = { x: size.width / 2, y: (top + bottom) / 2 };
  const from = groundAt(camera, size, middle.x, middle.y, upM);
  const to = groundAt(camera, size, middle.x + sx, middle.y + sy, upM);
  return from === null || to === null ? null : to.sub(from);
}

/**
 * Each frame the page asks for, the person's own turn and tilt kept (only a new view poses them):
 * a roof just closed keeps the zoom — the view moves only where it
 * lies off the screen, and then by the smallest move; one too big to fit at this zoom, and every
 * other frame, is posed (`pose`).
 */
export function useFrameOn(
  frameOn: object | null,
  reveal: Reveal | null,
  controls: RefObject<CameraControlsImpl | null>,
  view: {
    readonly camera: Camera;
    readonly size: Size;
    readonly free: { readonly top: number; readonly bottom: number };
    readonly still: boolean;
    readonly invalidate: () => void;
  },
  pose: () => void,
): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new close is what asks for the frame
  useEffect(() => {
    if (frameOn === null) return;
    const rig = controls.current;
    const shift =
      rig !== null && reveal !== null && frameOn === reveal.on
        ? revealShift(view.camera, view.size, view.free, reveal)
        : null;
    if (rig === null || shift === null) {
      pose();
      return;
    }
    if (shift.lengthSq() === 0) return;
    // From where the camera looks now, as the shift was read there, also while it still moves.
    const at = rig.getTarget(new Vector3(), false).add(shift);
    void rig.moveTo(at.x, at.y, at.z, !view.still);
    view.invalidate();
  }, [frameOn]);
}

/**
 * A frame the person may leave with nothing done (the size card): `keep` is its ask, and where the
 * camera stood as it came is kept; `back`, made as the card is left with no roof placed (Esc, ×),
 * puts the camera there again, so leaving the card leaves the map as it was.
 */
export interface FrameKept {
  readonly keep: object | null;
  readonly back: { readonly from: object } | null;
}

/** The camera kept for a frame and given back (`FrameKept`); called before `useFrameOn`, so it reads where the camera stood. */
export function useFrameKept(
  kept: FrameKept,
  controls: RefObject<CameraControlsImpl | null>,
  still: boolean,
  invalidate: () => void,
): void {
  const before = useRef<{ on: object; position: Vector3; target: Vector3 } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new frame to keep is what reads the camera
  useEffect(() => {
    const rig = controls.current;
    if (kept.keep === null || rig === null) return;
    const position = rig.getPosition(new Vector3());
    before.current = { on: kept.keep, position, target: rig.getTarget(new Vector3()) };
  }, [kept.keep]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new ask to go back is what moves it
  useEffect(() => {
    const was = before.current;
    const rig = controls.current;
    if (kept.back === null || was === null || rig === null || kept.back.from !== was.on) return;
    before.current = null;
    const { position: p, target: t } = was;
    void rig.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, !still);
    invalidate();
  }, [kept.back]);
}
