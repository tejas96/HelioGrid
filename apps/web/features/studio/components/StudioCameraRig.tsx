'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioView, ZoomEnds } from '@heliogrid/domain';
import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type CameraControlsImpl from 'camera-controls';
import { memo, type RefObject, useEffect, useRef } from 'react';
import { Fog, type PerspectiveCamera, Vector3 } from 'three';
import { useCameraHolds } from '../hooks/use-arrow-press-hold';
import { useCameraFraming } from '../hooks/use-camera-framing';
import { useCameraHands } from '../hooks/use-camera-hands';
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
  fitDistance,
  fitMiddle,
  fitSpread,
  fitSpreadLeast,
  POSE,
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

/** How long the camera takes to fly to a new view, in seconds. */
const FLY_SECONDS = 0.25;
/**
 * The camera's near plane, as a share of its distance: depth stays fine enough at every zoom that
 * the ground's layers, a centimetre apart, never show through each other.
 */
const NEAR_SHARE = 0.02;

/** The view held still under a held arrow, whatever is in sight. */
const ARROW_HOLD = { clear: null } as const;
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
  arrowHeld,
  lidar,
  sun,
}: {
  view: StudioView;
  free: { readonly top: number; readonly bottom: number };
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
  /** The size card's frame: left with no roof placed, the camera goes back where it stood. */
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
  /**
   * An arrow on the model is held: the camera holds still under the finger, and the frames the
   * sheet's room or the roof's height would ask wait for it to be let go.
   */
  arrowHeld: boolean;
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
  const near = fit?.near === true;
  const inputs = { clear: box, metresPerPixel, size, free, still, view, lidar, square, near };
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

  // The free room between the bars: the framed ground sits in its middle, whatever the camera does.
  useGlidingMiddle(
    camera,
    size,
    free,
    {
      still,
      // A held arrow holds the view still, whatever the bars do, until it is let go.
      held: arrowHeld ? ARROW_HOLD : heldView,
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

  useFrameKept(kept, controls, still, invalidate);
  useFrameOn(frameOn, reveal, controls, { camera, size, free, still, invalidate }, () =>
    poseFor(view, !still, true, false),
  );
  useLookHeight(controls, posed, framing.lookUp, fit?.upM ?? 0, still, arrowHeld, invalidate);
  const holdFor = useCameraHolds(controls, map, arrowHeld);

  // LiDAR's limits are the scan's whole ground, and the top view's the whole square: worked afresh
  // either way. LiDAR's tilt is the one every 3D view keeps, so the view stays as it was left.
  // biome-ignore lint/correctness/useExhaustiveDependencies: LiDAR, the view, the square or the Objects step changing changes them
  useEffect(() => {
    const rig = controls.current;
    if (rig === null || posed.current === null) return;
    framing.reset(rig);
    invalidate();
  }, [lidar, view, square, near]);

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

  /**
   * The view framed round the roofs, or round the pin before a roof, flown to or set at once;
   * `turn`: turned and tilted to the view's own pose, else kept as the person left it.
   */
  /** The farthest the camera must be able to stand: every roof whole in view; 0 before a roof. */
  const roofsFrame = () => (fit === null ? 0 : fitDistance(size, free, fitSpreadLeast(fit)));
  const poseFor = (to: StudioView, move: boolean, fade = true, turn = true) => {
    const rig = controls.current;
    if (rig === null) return;
    // The roofs framed with room round them; before a roof, the picture at its own sharpness.
    const framed = roofsFrame();
    const distance =
      fit !== null
        ? fitDistance(size, free, fitSpread(fit))
        : firstViewDistance(sharpness, size, free, POSE[to].tilt, fitDistance(size, free));
    const { upM, ...middle } = fitMiddle(fit);
    // The picture fills the view where it can, but the camera may always stand far enough to
    // show every roof whole (`framed`): a site's roofs can lie wider than the picture's sharp
    // ground. A limit the sun's path widened is let go here.
    flyTo(rig, {
      distance: framed,
      going: distance,
      at: new Vector3(middle.east, upM, -middle.north),
      tilt: turn ? POSE[to].tilt : framing.tiltOf(rig),
      turn: turn ? POSE[to].turn : null,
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
    const pose = sunViewIn(frame, size, free, box);
    flyTo(rig, {
      distance: pose.distance,
      going: pose.distance,
      at: new Vector3(pose.at.east, pose.at.upM, -pose.at.north),
      tilt: pose.tilt,
      turn: pose.turn,
      move,
      fade: true,
    });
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
      hold: (holding) => holdFor('aim', holding),
      drawRound: (square, into) => lens.draw(gl, scene, camera, size, square, into),
    });
  });

  return (
    <CameraControls ref={controls} makeDefault smoothTime={still ? 0 : FLY_SECONDS} dollyToCursor />
  );
});
