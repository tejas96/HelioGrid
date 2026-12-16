'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioView, ZoomEnds } from '@heliogrid/domain';
import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type CameraControlsImpl from 'camera-controls';
import { memo, type RefObject, useEffect, useRef } from 'react';
import { Fog, type PerspectiveCamera, Vector3 } from 'three';
import { useCameraFraming } from '../hooks/use-camera-framing';
import { useCameraHands } from '../hooks/use-camera-hands';
import type { ChromeRoom } from '../hooks/use-chrome-room';
import { useGlidingMiddle, useLookHeight } from '../hooks/use-gliding-middle';
import { useStudioWheel } from '../hooks/use-studio-wheel';
import { useSunView } from '../hooks/use-sun-view';
import { useViewMeeting } from '../hooks/use-view-meeting';
import { driveOf, type StudioDrive } from './camera-drive';
import { type CameraEnd, cameraEnd, fadeIfMovedFrom, inFlight } from './camera-fade';
import type { FrameTo } from './camera-framing';
import { type ClearGround, firstViewDistance, hazeOf, type Sharpness } from './camera-limits';
import { rigZoomEnds } from './camera-moves';
import {
  bindHands,
  closeDistance,
  fitDistance,
  fitMiddle,
  fitSpread,
  fitSpreadLeast,
  poseOf,
  type SceneFit,
  type SunFrame,
  sunViewIn,
} from './camera-poses';
import { type FrameKept, type Reveal, useFrameKept, useFrameOn } from './camera-reveal';
import { SceneLens } from './scene-lens';
import { keepPlanes, type SceneRoom } from './scene-room';

export type { StudioDrive } from './camera-drive';
export type { ClearGround } from './camera-limits';
export type { SunFrame } from './camera-poses';
// A view of the Structure step's steel takes the camera over while it stands (`T-M05-005`).
export { StudioSteelCameraSwap } from './StudioSteelCameras';

/** How long the camera takes to fly to a new view, in seconds. */
const FLY_SECONDS = 0.25;
/**
 * The camera's near plane, as a share of its distance: depth stays fine enough at every zoom that
 * the ground's layers, a centimetre apart, never show through each other.
 */
const NEAR_SHARE = 0.02;

/** Where the camera looks from for a view, framing the ground around the pin in the room left free. */
export const StudioCameraRig = memo(function StudioCameraRig({
  view,
  free,
  still,
  heldView,
  clear,
  sharpness,
  room,
  drive,
  onTurn,
  onZoomEnds,
  fit,
  frameOn,
  kept,
  reveal,
  lidar,
  sun,
}: {
  view: StudioView;
  free: ChromeRoom;
  still: boolean;
  /** The view stays still as the bars change (drawing, Roofs, the picker) while `clear` is in sight. */
  heldView: StudioScreen['heldView'];
  /** The roofs' ground: the view frames them when it opens. */
  fit: SceneFit | null;
  /**
   * A roof closed: each new value frames the roofs once, with the box from this same render, so the
   * new roof is in it. The camera stays in its view.
   */
  frameOn: object | null;
  /** The size card's or the change card's frame: left, the camera goes back where it stood. */
  kept: FrameKept;
  /** A roof just closed: kept in view by the smallest move, the zoom kept; `null` with none. */
  reveal: Reveal | null;
  /** The picture's sharp ground: the camera never shows past it. `null`: the grid, or no picture yet. */
  clear: ClearGround | null;
  /** The picture's ground per pixel: how close the camera comes, and what the first view opens on. */
  sharpness: Sharpness;
  /** How big the scene is: the far plane grows with it (`sceneRoomOf`). */
  room: SceneRoom;
  /** Filled with what the page's own controls ask of the camera. */
  drive: RefObject<StudioDrive | null>;
  /** Told the view's turn from north up, in radians, each time it changes. */
  onTurn: (turn: number) => void;
  /** Told when the camera reaches or leaves the nearest or the farthest it may stand (A8). */
  onZoomEnds: (ends: ZoomEnds) => void;
  /** LiDAR is on: the camera may stand out over the scan's whole ground and look anywhere on it. */
  lidar: boolean;
  /** The time strip is open: its view frames the day's path over the roofs; `null` while closed. */
  sun: SunFrame | null;
}) {
  const controls = useRef<CameraControlsImpl>(null);
  const { metresPerPixel, openingClear } = sharpness;
  const square = openingClear !== null;
  const camera = useThree((three) => three.camera) as PerspectiveCamera;
  const size = useThree((three) => three.size);
  const invalidate = useThree((three) => three.invalidate);
  const scene = useThree((three) => three.scene);
  const gl = useThree((three) => three.gl);
  const map = gl.domElement;

  // The picture holds the camera (`camera-framing.ts`); a resize resets its limits.
  const { west, east, south, north } = clear ?? { west: 0, east: 0, south: 0, north: 0 };
  const held = clear !== null;
  const box = held ? { west, east, south, north } : null;
  // The Objects step comes nearer than the picture's sharpness; the Structure step to a bar of steel.
  const own = { near: fit?.near === true, steel: fit?.steel === true };
  const inputs = { clear: box, metresPerPixel, size, free, still, view, lidar, square, ...own };
  const framing = useCameraFraming(inputs);
  const { width, height } = size;
  const { top: barTop, bottom: barBottom } = free;
  // biome-ignore lint/correctness/useExhaustiveDependencies: these are what the limits are worked from
  useEffect(() => {
    const rig = controls.current;
    if (rig === null) return;
    framing.reset(rig);
    invalidate();
  }, [held, west, east, south, north, metresPerPixel, width, height, still, barTop, barBottom]);

  // The loupe's own small picture on the graphics chip, kept between its draws.
  const lens = useRef(new SceneLens()).current;
  useEffect(() => () => lens.dispose(), [lens]);

  const told = useRef<number | null>(null);
  const toldEnds = useRef<ZoomEnds | null>(null);
  const looked = useRef(new Vector3()).current;
  // Each drawn frame sets the haze from where the camera stands now, the limits for the tilt it is
  // going to, and the room it may look in.
  useFrame(() => {
    const rig = controls.current;
    if (rig === null) return;
    const { fog } = scene;
    // The far ground fades into the sky, or the page straight down, before the picture's edge.
    if (fog instanceof Fog) {
      const haze = hazeOf(
        camera.position,
        rig.getTarget(looked),
        rig.polarAngle,
        rig.distance,
        box,
      );
      fog.near = haze.near;
      fog.far = haze.far;
    }
    keepPlanes(camera, room, rig.distance, NEAR_SHARE);
    if (told.current !== rig.azimuthAngle) {
      told.current = rig.azimuthAngle;
      onTurn(rig.azimuthAngle);
    }
    framing.keepIn(rig);
    const ends = rigZoomEnds(rig);
    const was = toldEnds.current;
    if (was === null || was.nearest !== ends.nearest || was.farthest !== ends.farthest) {
      toldEnds.current = ends;
      onZoomEnds(ends);
    }
  });

  const middle = useGlidingMiddle(
    camera,
    size,
    free,
    {
      still,
      held: heldView,
      view,
      flying: () => controls.current !== null && inFlight(controls.current),
    },
    invalidate,
  );
  // A view is flown to when it is picked (faded with Reduce Motion), set at once the first time,
  // and fitted once more as the bars and the picture arrive while the person has not moved it; a
  // resize keeps where the person turned the camera.
  const load = {
    view,
    measured: free.top > 0 || free.bottom > 0,
    pictured: metresPerPixel !== null,
  };
  const { posed, touched } = useViewMeeting(controls, load, (rig, meeting) => {
    bindHands(rig, view === 'top');
    poseFor(view, meeting === 'fly' && !still, meeting === 'fly');
  });
  useStudioWheel(controls, map, drive, still, invalidate, touched);
  useCameraHands(controls, map, view === 'top');

  useFrameKept(kept, controls, (back) => {
    if (controls.current !== null) flyTo(controls.current, { ...back, move: !still, fade: true });
  });
  const { ahead, settle } = middle;
  const frameView = { camera, size, free, still, invalidate, ahead, settle };
  useFrameOn(frameOn, reveal, controls, frameView, (move) => poseFor(view, move, true, false));
  useLookHeight(controls, posed, framing.lookUp, fit?.upM ?? 0, still, invalidate);

  // LiDAR's limits are the scan's whole ground, the top view's the whole square: worked afresh either
  // way. LiDAR's tilt is every 3D view's, so the view stays as it was left.
  // biome-ignore lint/correctness/useExhaustiveDependencies: LiDAR, the view, the square or the Objects step changing changes them
  useEffect(() => {
    const rig = controls.current;
    if (rig === null || posed.current === null) return;
    framing.reset(rig);
    invalidate();
  }, [lidar, view, square, own.near, own.steel]);

  // The time strip opened out of the top view frames the day's path; closed, the person has the
  // view they had before it — or, where they moved the sun's view, that one (`viewAfterSun`).
  const sunShown = sun !== null && view !== 'top';
  const openSun = () => {
    if (sun !== null) poseSun(sun, !still);
  };
  useSunView(controls, posed, sunShown, openSun, (to) => {
    const rig = controls.current;
    if (rig === null || to === null) return poseFor(view, !still);
    // The limit the sun's frame widened is let go: the view comes in to where the picture holds it.
    const at = new Vector3(to.target.east, to.upM, -to.target.north);
    const frame = { distance: roofsFrame(), going: to.distance, at, tilt: to.tilt, turn: to.turn };
    flyTo(rig, { ...frame, move: !still, fade: true });
  });

  const fadeIfMoved = (rig: CameraControlsImpl, before: CameraEnd) => {
    if (still) fadeIfMovedFrom(map, rig, before);
  };

  /** The farthest the camera must be able to stand: every roof whole in view; 0 before a roof. */
  const roofsFrame = () => (fit === null ? 0 : fitDistance(size, free, fitSpreadLeast(fit)));
  /**
   * The view framed round the roofs, or the pin before one, flown to or set at once; `turn`: at the
   * view's own pose, else turned and tilted as the person left it.
   */
  const poseFor = (to: StudioView, move: boolean, fade = true, turn = true) => {
    const rig = controls.current;
    if (rig === null) return;
    // The roofs framed with room round them; before a roof, the picture at its own sharpness.
    const framed = roofsFrame();
    const pose = poseOf(to, { size, free }, fit);
    const tilt = turn ? pose.tilt : framing.tiltOf(rig);
    const turned = turn ? pose.turn : rig.azimuthAngle;
    const distance =
      fit === null
        ? firstViewDistance(sharpness, size, free, pose.tilt, fitDistance(size, free))
        : fit.close === true
          ? closeDistance({ size, free }, fit, turned, tilt)
          : fitDistance(size, free, fitSpread(fit));
    const { upM, ...middle } = fitMiddle(fit);
    // The picture fills the view where it can, but the camera may always stand far enough to
    // show every roof whole (`framed`): a site's roofs can lie wider than the picture's sharp
    // ground. A limit the sun's path widened is let go here.
    flyTo(rig, {
      distance: framed,
      going: distance,
      // Half way down to the lowest roof: all of them stand in the middle of the room.
      at: new Vector3(middle.east, upM - (fit?.dropM ?? 0) / 2, -middle.north),
      tilt,
      turn: turn ? pose.turn : null,
      move,
      fade,
    });
  };

  /** Flies the camera to a frame (`camera-framing.ts`), faded with Reduce Motion. */
  const flyTo = (rig: CameraControlsImpl, to: FrameTo & { readonly fade: boolean }) => {
    const before = cameraEnd(rig);
    framing.flyTo(rig, to);
    if (to.fade) fadeIfMoved(rig, before);
    invalidate();
  };

  /** The sun's view: the roofs framed first, the day's path arching over them in the sky. */
  const poseSun = (frame: SunFrame, move: boolean) => {
    const rig = controls.current;
    if (rig === null) return;
    const { at, distance, tilt, turn } = sunViewIn(frame, size, free, box);
    const look = new Vector3(at.east, at.upM, -at.north);
    flyTo(rig, { distance, going: distance, at: look, tilt, turn, move, fade: true });
  };

  // The page's own controls: each moves the camera as a gesture would, inside the same limits.
  useEffect(() => {
    drive.current = driveOf({
      flat: view === 'top',
      rig: () => controls.current,
      camera,
      map,
      size,
      still,
      fadeIfMoved,
      touched,
      // The camera holds still while a finger aims a corner.
      hold: (holding) => {
        if (controls.current !== null) controls.current.enabled = !holding;
      },
      drawRound: (square, into) => lens.draw(gl, scene, camera, size, square, into),
    });
  });

  return (
    <CameraControls ref={controls} makeDefault smoothTime={still ? 0 : FLY_SECONDS} dollyToCursor />
  );
});
