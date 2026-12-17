'use client';
import type { GroundBox } from '@heliogrid/domain';
import { theme } from '@heliogrid/theme';
import type CameraControlsImpl from 'camera-controls';
import { type RefObject, useEffect, useRef } from 'react';
import { type Camera, Plane, Raycaster, Spherical, Vector2, Vector3 } from 'three';
import { eased } from './StudioRoofMotion';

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

/** How far the view's middle stands off, or has still to glide, in CSS pixels: right and down. */
export interface MiddleShift {
  readonly across: number;
  readonly down: number;
}

const NO_SHIFT: MiddleShift = { across: 0, down: 0 };

/**
 * How far to move the camera's target so the new roof shows whole in the free part of the screen,
 * by the smallest move (`T-M05-002`, A10): nothing where it shows already; `null` where it cannot fit
 * at this zoom, and the view must go out to frame it. `ahead`: the view's middle still gliding as a
 * sheet slides in — the box is judged where it will stand, so the camera never moves for room the
 * glide gives anyway.
 */
export function revealShift(
  camera: Camera,
  size: Size,
  free: { readonly top: number; readonly bottom: number },
  reveal: Reveal,
  ahead: MiddleShift = NO_SHIFT,
): Vector3 | null {
  const { box, upM } = reveal;
  const corners = [
    [box.west, box.south],
    [box.east, box.south],
    [box.east, box.north],
    [box.west, box.north],
  ].map(([east = 0, north = 0]) => new Vector3(east, upM, -north).project(camera));
  // The lens moving its middle right or down moves the picture left or up by as much.
  const xs = corners.map((at) => ((at.x + 1) / 2) * size.width - ahead.across);
  const ys = corners.map((at) => ((1 - at.y) / 2) * size.height - ahead.down);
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

/** The view's middle still glides (`useGlidingMiddle`): a camera move asked now rides with it. */
const glides = (ahead: MiddleShift): boolean => ahead.across !== 0 || ahead.down !== 0;

/**
 * The camera carried on the curve and in the time the view's middle glides (`useGlidingMiddle`), so a
 * move asked as a sheet slides in and the glide are one move: the rig's own quicker ease ran ahead of
 * the glide, and the roof dropped, then glided back. `place` puts the camera `s` of the way there. A
 * hand on the map stops it. Gives back the way to stop it.
 */
function rideWithGlide(
  rig: CameraControlsImpl,
  place: (s: number) => void,
  invalidate: () => void,
): () => void {
  const start = performance.now();
  const ms = theme.motion.durations.emphasised;
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    rig.removeEventListener('controlstart', stop);
  };
  const step = (now: number) => {
    const s = eased((now - start) / ms);
    place(s);
    invalidate();
    if (s < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  rig.addEventListener('controlstart', stop);
  frame = requestAnimationFrame(step);
  return stop;
}

/**
 * A frame posed as the view's middle glides, ridden with it: `pose` sets the camera where the frame
 * stands at once, and the camera goes there from where it stands now on the glide's curve. A pose's
 * zoom out pulled the roof down under the head while the glide lifted it.
 */
function ridePose(rig: CameraControlsImpl, pose: () => void, invalidate: () => void): () => void {
  const [fromAt, fromLook] = [
    rig.getPosition(new Vector3(), false),
    rig.getTarget(new Vector3(), false),
  ];
  pose();
  const [toAt, toLook] = [rig.getPosition(new Vector3()), rig.getTarget(new Vector3())];
  const place = (s: number) =>
    void rig.lerpLookAt(
      fromAt.x,
      fromAt.y,
      fromAt.z,
      fromLook.x,
      fromLook.y,
      fromLook.z,
      toAt.x,
      toAt.y,
      toAt.z,
      toLook.x,
      toLook.y,
      toLook.z,
      s,
      false,
    );
  place(0);
  return rideWithGlide(rig, place, invalidate);
}

/** What a frame moves the camera with: the view as it stands, and how its middle glides. */
interface FrameView {
  readonly camera: Camera;
  readonly size: Size;
  /** The room round the picture, and the canvas's own size as the same layout measured it. */
  readonly free: {
    readonly top: number;
    readonly bottom: number;
    readonly wide: number;
    readonly high: number;
  };
  readonly still: boolean;
  readonly invalidate: () => void;
  /** How far the view's middle has still to glide (`useGlidingMiddle`). */
  readonly ahead: () => MiddleShift;
  /** Lays the view's middle for the room as it is now, gliding there: a pose counts on it. */
  readonly settle: () => void;
}

/**
 * The camera moved by `shift` from where it looks now — also while it still moves, as the shift was
 * read there —, riding with the glide (`ride`) or by the rig's own ease. Gives back the way to stop a ride.
 */
function moveBy(
  rig: CameraControlsImpl,
  shift: Vector3,
  ride: boolean,
  view: FrameView,
): (() => void) | null {
  const from = rig.getTarget(new Vector3(), false);
  const at = from.clone().add(shift);
  if (ride) {
    const on = new Vector3();
    const place = (s: number) => {
      on.lerpVectors(from, at, s);
      void rig.moveTo(on.x, on.y, on.z, false);
    };
    return rideWithGlide(rig, place, view.invalidate);
  }
  void rig.moveTo(at.x, at.y, at.z, !view.still);
  view.invalidate();
  return null;
}

/** A frame posed: the middle laid for the room first, then flown to, or ridden with its glide. */
function posed(
  rig: CameraControlsImpl | null,
  view: FrameView,
  pose: (move: boolean) => void,
): (() => void) | null {
  view.settle();
  if (rig !== null && !view.still && glides(view.ahead()))
    return ridePose(rig, () => pose(false), view.invalidate);
  pose(!view.still);
  return null;
}

/**
 * Each frame the page asks for, the person's own turn and tilt kept (only a new view poses them):
 * a roof just closed keeps the zoom — the view moves only where it
 * lies off the screen, and then by the smallest move; one too big to fit at this zoom, and every
 * other frame, is posed (`pose`, flown to or set at once). A move asked while the view's middle
 * still glides rides with it.
 */
export function useFrameOn(
  frameOn: object | null,
  reveal: Reveal | null,
  controls: RefObject<CameraControlsImpl | null>,
  view: FrameView,
  pose: (move: boolean) => void,
): void {
  const riding = useRef<(() => void) | null>(null);
  // A frame asked while the picture still has its old size waits for its new one (`resizing`).
  const waiting = useRef(false);
  useEffect(() => () => riding.current?.(), []);
  const frame = () => {
    if (frameOn === null) return;
    riding.current?.();
    const rig = controls.current;
    const ahead = view.ahead();
    const shift =
      rig !== null && reveal !== null && frameOn === reveal.on
        ? revealShift(view.camera, view.size, view.free, reveal, ahead)
        : null;
    if (rig === null || shift === null) riding.current = posed(rig, view, pose);
    else if (shift.lengthSq() === 0) riding.current = null;
    else riding.current = moveBy(rig, shift, !view.still && glides(ahead), view);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new close is what asks for the frame
  useEffect(() => {
    waiting.current = frameOn !== null && resizing(view);
    if (!waiting.current) frame();
  }, [frameOn]);
  const { size, free } = view;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the picture taking the frame's size runs the frame that waits
  useEffect(() => {
    if (!waiting.current || resizing(view)) return;
    waiting.current = false;
    frame();
  }, [size.width, size.height, free.wide, free.high]);
}

/**
 * The picture's size and the room round it come from two layouts while the canvas takes a new size
 * (the phone's keyboard going down, the phone turned): the room is the new one, the picture still the
 * old. A frame worked out then finds no room for its part and poses it close up; it waits instead.
 */
function resizing({ size, free }: FrameView): boolean {
  if (free.wide <= 0 || free.high <= 0) return false;
  return Math.abs(size.width - free.wide) > 1 || Math.abs(size.height - free.high) > 1;
}

/**
 * A frame the person may leave with nothing done (the size card, the card that changes the steel):
 * `keep` is its ask, and where the camera stood as it came is kept; `back`, made as the card is left
 * (Esc, ×), puts the camera there again, so leaving the card leaves the map as it was.
 */
export interface FrameKept {
  readonly keep: object | null;
  readonly back: { readonly from: object } | null;
}

/** Where a kept view stood, as a frame is flown to (`FrameTo`): its point, how far off, its tilt and turn. */
export interface ViewKept {
  readonly at: Vector3;
  readonly distance: number;
  readonly going: number;
  readonly tilt: number;
  readonly turn: number;
}

/**
 * The camera kept for a frame and given back (`FrameKept`); called before `useFrameOn`, so it reads where
 * the camera stood. It is flown back as a frame is (`giveBack`), so the limits and the room it may look in
 * are set round it again: a point the card's frame left outside them is never cut off.
 */
export function useFrameKept(
  kept: FrameKept,
  controls: RefObject<CameraControlsImpl | null>,
  giveBack: (view: ViewKept) => void,
): void {
  const before = useRef<{ on: object; view: ViewKept } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new frame to keep is what reads the camera
  useEffect(() => {
    const rig = controls.current;
    if (kept.keep === null || rig === null) return;
    const at = rig.getTarget(new Vector3());
    const way = rig.getSpherical(new Spherical(), true);
    before.current = {
      on: kept.keep,
      view: { at, distance: way.radius, going: way.radius, tilt: way.phi, turn: way.theta },
    };
  }, [kept.keep]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new ask to go back is what moves it
  useEffect(() => {
    const was = before.current;
    if (kept.back === null || was === null || kept.back.from !== was.on) return;
    before.current = null;
    giveBack(was.view);
  }, [kept.back]);
}
