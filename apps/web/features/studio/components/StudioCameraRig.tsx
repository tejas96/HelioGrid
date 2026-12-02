'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import type { StudioView } from '@heliogrid/domain';
import { CameraControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type CameraControlsImpl from 'camera-controls';
import { memo, type RefObject, useEffect, useRef } from 'react';
import { Fog, type PerspectiveCamera, Vector3 } from 'three';
import { useCameraHolds } from '../hooks/use-arrow-press-hold';
import { useCameraFraming } from '../hooks/use-camera-framing';
import { useGlidingMiddle, useLookHeight } from '../hooks/use-gliding-middle';
import { useStudioWheel } from '../hooks/use-studio-wheel';
import { useSunView } from '../hooks/use-sun-view';
import { driveOf, type StudioDrive } from './camera-drive';
import { type CameraEnd, cameraEnd, fadeIfMovedFrom, inFlight } from './camera-fade';
import type { FrameTo } from './camera-framing';
import { type ClearGround, hazeOf, openingDistance, type Sharpness } from './camera-limits';
import {
  bindHands,
  fitDistance,
  fitMiddle,
  fitSpread,
  fitSpreadLeast,
  LIDAR_TILT_MAX,
  POSE,
  poseTilt,
  type SceneFit,
  type SunFrame,
  sunViewOf,
} from './camera-poses';
import { type Reveal, useFrameOn } from './camera-reveal';
import { SceneLens } from './scene-lens';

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
  sharpness: { metresPerPixel, openingMetresPerPixel },
  drive,
  onTurn,
  fit,
  frameOn,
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
  /** A roof just closed: kept in view by the smallest move, the zoom kept; `null` with none. */
  reveal: Reveal | null;
  /** The picture's sharp ground: the camera never shows past it. `null`: the grid, or no picture yet. */
  clear: ClearGround | null;
  /** The picture's ground per pixel: how close the camera comes, and what the first view opens on. */
  sharpness: Sharpness;
  /** Filled with what the page's own controls ask of the camera. */
  drive: RefObject<StudioDrive | null>;
  /** Told the view's turn from north up, in radians, each time it changes. */
  onTurn: (turn: number) => void;
  /**
   * An arrow on the model is held: the camera holds still under the finger, and the frames the
   * sheet's room or the roof's height would ask wait for it to be let go.
   */
  arrowHeld: boolean;
  /** LiDAR is on: the view keeps to a tilt its scan reads at. */
  lidar: boolean;
  /** The time strip is open: its view frames the day's path over the roofs; `null` while closed. */
  sun: SunFrame | null;
}) {
  const controls = useRef<CameraControlsImpl>(null);
  const camera = useThree((three) => three.camera) as PerspectiveCamera;
  const size = useThree((three) => three.size);
  const invalidate = useThree((three) => three.invalidate);
  const scene = useThree((three) => three.scene);
  const gl = useThree((three) => three.gl);
  const map = gl.domElement;
  useStudioWheel(controls, map, drive, still, invalidate);

  // The picture holds the camera (`camera-framing.ts`); a resize resets its limits.
  const { west, east, south, north } = clear ?? { west: 0, east: 0, south: 0, north: 0 };
  const held = clear !== null;
  const box = held ? { west, east, south, north } : null;
  const inputs = { clear: box, metresPerPixel, size, free, still, whole: lidar };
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
    const near = rig.distance * NEAR_SHARE;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    if (told.current !== rig.azimuthAngle) {
      told.current = rig.azimuthAngle;
      onTurn(rig.azimuthAngle);
    }
    framing.keepIn(rig);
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
  // A view is flown to when it is picked, and fitted once more when the bars are first measured and
  // when the picture arrives; a resize keeps where the person turned the camera.
  const posed = useRef<{
    readonly view: StudioView;
    readonly measured: boolean;
    readonly pictured: boolean;
  } | null>(null);
  useEffect(() => {
    const rig = controls.current;
    if (rig === null) return;
    const measured = free.top > 0 || free.bottom > 0;
    const pictured = metresPerPixel !== null;
    const was = posed.current;
    const settled =
      was !== null &&
      was.view === view &&
      (was.measured || !measured) &&
      (was.pictured || !pictured);
    if (settled) return;
    posed.current = { view, measured, pictured };
    bindHands(rig, view === 'top');
    if (lidar) rig.maxPolarAngle = Math.min(rig.maxPolarAngle, LIDAR_TILT_MAX);
    // A picked view is flown to (faded with Reduce Motion); the first view is set at once.
    poseFor(view, !still && was !== null && was.view !== view, was !== null && was.view !== view);
  });

  useFrameOn(frameOn, reveal, controls, { camera, size, free, still, invalidate }, () =>
    poseFor(view, !still, true, false),
  );
  useLookHeight(controls, posed, framing.lookUp, fit?.upM ?? 0, still, arrowHeld, invalidate);
  const holdFor = useCameraHolds(controls, map, arrowHeld);

  // LiDAR keeps the view to a tilt its scan reads at: opened from a low camera, it rises to it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: LiDAR turning on or off is what moves it
  useEffect(() => {
    const rig = controls.current;
    if (rig === null || posed.current === null) return;
    bindHands(rig, view === 'top');
    // LiDAR's limits are the scan's whole ground, not the picture's: worked afresh either way.
    framing.reset(rig);
    if (!lidar || view === 'top') return;
    rig.maxPolarAngle = Math.min(rig.maxPolarAngle, LIDAR_TILT_MAX);
    if (framing.tiltOf(rig) <= LIDAR_TILT_MAX) return;
    const before = cameraEnd(rig);
    void rig.rotateTo(rig.azimuthAngle, POSE['3d'].tilt, !still);
    fadeIfMoved(rig, before);
    invalidate();
  }, [lidar]);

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
        : (openingDistance(openingMetresPerPixel, size, window.devicePixelRatio) ??
          fitDistance(size, free));
    const { upM, ...middle } = fitMiddle(fit);
    // The picture fills the view where it can, but the camera may always stand far enough to
    // show every roof whole (`framed`): a site's roofs can lie wider than the picture's sharp
    // ground. A limit the sun's path widened is let go here.
    flyTo(rig, {
      distance: framed,
      going: distance,
      at: new Vector3(middle.east, upM, -middle.north),
      tilt: poseTilt(to, lidar, turn, framing.tiltOf(rig)),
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

  /** The sun's view: the day's path framed whole, arching over the roofs against the sky. */
  const poseSun = (frame: SunFrame, move: boolean) => {
    const rig = controls.current;
    if (rig === null) return;
    const pose = sunViewOf(frame, size, free, box);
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
      rig: () => controls.current,
      camera,
      map,
      size,
      still,
      fadeIfMoved,
      hold: (holding) => holdFor('aim', holding),
      drawRound: (square, into) => lens.draw(gl, scene, camera, size, square, into),
    });
  });

  return (
    <CameraControls ref={controls} makeDefault smoothTime={still ? 0 : FLY_SECONDS} dollyToCursor />
  );
});
