'use client';
import type { TowardSun } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Html, Line } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import { type Mesh, type Object3D, Raycaster } from 'three';
import type { SunSkyShown } from '../hooks/use-sun-sky';
import type { ClearGround } from './camera-limits';
import { fitMiddle, fitSpread, type SceneFit, type SunFrame, sunViewOf } from './camera-poses';
import { SunDisc } from './StudioSunDisc';

/** The day picked: one solid path, thick; the other days: thin and faint (R14, R15). */
const PATH_PX = 3.5;
const GHOST_PX = 2;
const GHOST_SEEN = 0.42;
/** A finger's reach along a ghost path, in CSS pixels: a tap on it picks its day (rule S1). */
const GHOST_TOUCH_PX = 44;
/** The hours sit in the scene's layer, under the bars and sheets; drei's own reaches over them. */
const HOUR_LAYER: [number, number] = [1, 0];

/**
 * The sun's path arcs round the roofs as wide as they are across, so its ends come down beside
 * them, never on them, and the sun's view (`StudioCameraRig`) frames it whole, arching over the
 * house against the sky; a small house still gets a street's width of sky.
 */
const PATH_MIN_M = 30;
const PATH_MAX_M = 150;
const PATH_SHARE = 1;

/** Where the day's path stands: round the roofs' middle. */
export function pathRoom(fit: SceneFit | null) {
  const middle = fitMiddle(fit);
  const across = fit === null ? 0 : Math.hypot(fit.east - fit.west, fit.north - fit.south);
  const radiusM = Math.min(PATH_MAX_M, Math.max(PATH_MIN_M, across * PATH_SHARE));
  return { centre: { east: middle.east, north: middle.north }, radiusM };
}

/**
 * The day's path round the roofs and the sun's view's frame of it, where its noon sun stands;
 * `null` while the sun's bar is closed.
 */
export function useSunPath(fit: SceneFit | null, sky: Pick<SunSkyShown, 'noon'> | null) {
  const noon = sky?.noon ?? null;
  return useMemo(() => {
    const room = pathRoom(fit);
    const frame: SunFrame | null =
      noon === null
        ? null
        : {
            east: room.centre.east,
            north: room.centre.north,
            radiusM: room.radiusM,
            roofsSpreadM: fit === null ? 0 : fitSpread(fit),
            noonAzimuthDegrees: noon.azimuthDegrees,
            noonElevationDegrees: noon.elevationDegrees,
          };
    return { room, frame };
  }, [fit, noon]);
}

/**
 * Each frame, an hour mark that covers a roof's label on the screen gives way (rule S2): the page
 * measures the marks and the labels, the data's rule decides.
 */
function HoursGiveWay({ shown }: { shown: SunSkyShown['hoursShown'] }) {
  const canvas = useThree((three) => three.gl.domElement);
  const asked = useRef(false);
  // Measured once a frame is on the screen: drei moves each hour mark in its own frame step, so a
  // read in the same step could see last frame's places, and with frames drawn on demand none would
  // come after to put it right.
  const measure = () => {
    asked.current = false;
    const root = canvas.closest('.hg-studio');
    if (root === null) return;
    const hours = Array.from(root.querySelectorAll<HTMLElement>('.hg-sun-hour'));
    const labelNodes = root.querySelectorAll('.hg-roof-marks .hg-roof-at > *');
    // No roof's label on the screen: every mark shows, with no layout read.
    if (labelNodes.length === 0) {
      for (const hour of hours) if (hour.dataset.gone === 'true') hour.dataset.gone = 'false';
      return;
    }
    const boxOf = (node: Element) => node.getBoundingClientRect();
    const keep = shown(hours.map(boxOf), Array.from(labelNodes, boxOf));
    hours.forEach((hour, index) => {
      const gone = String(keep[index] === false);
      if (hour.dataset.gone !== gone) hour.dataset.gone = gone;
    });
  };
  useFrame(() => {
    if (asked.current) return;
    asked.current = true;
    requestAnimationFrame(measure);
  });
  return null;
}

/**
 * Something solid — a roof, the street — stands along the tap's line nearer than the path. Lines and
 * see-through or depth-only parts (the paths, the disc's glow, the shade casters) never hide it.
 */
function solidBefore(scene: Object3D, event: ThreeEvent<MouseEvent>): boolean {
  const caster = new Raycaster(event.ray.origin, event.ray.direction, 0, event.distance);
  caster.camera = event.camera;
  return caster.intersectObjects(scene.children, true).some(({ object }) => {
    if (object.type !== 'Mesh' || !object.visible) return false;
    const { material } = object as Mesh;
    const first = Array.isArray(material) ? material[0] : material;
    return first !== undefined && first.colorWrite !== false && first.transparent !== true;
  });
}

/** Another day's path: faint, with a finger's reach along it that makes it the day (rule S1). */
function GhostPath({
  points,
  colour,
  onPick,
}: {
  points: readonly [number, number, number][];
  colour: string;
  onPick: () => void;
}) {
  const scene = useThree((three) => three.scene);
  const canvas = useThree((three) => three.gl.domElement);
  const pointer = (on: boolean) => {
    const holder = canvas.closest<HTMLElement>('.hg-studio-scene');
    if (holder !== null) holder.dataset.pointer = on ? 'pick' : 'none';
  };
  // A path picked becomes the day and leaves the ghosts with no pointer-out: the cursor goes with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: on unmount alone
  useEffect(() => () => pointer(false), []);
  const pick = (event: ThreeEvent<MouseEvent>) => {
    // A roof or the street nearer along the same line takes the tap: the path is behind it.
    if (solidBefore(scene, event)) return;
    event.stopPropagation();
    onPick();
  };
  return (
    <>
      <Line
        points={points}
        color={colour}
        lineWidth={GHOST_PX}
        transparent
        opacity={GHOST_SEEN}
        toneMapped={false}
        fog={false}
      />
      <Line
        points={points}
        color={colour}
        lineWidth={GHOST_TOUCH_PX}
        transparent
        opacity={0}
        depthWrite={false}
        toneMapped={false}
        fog={false}
        onClick={pick}
        onPointerOver={() => pointer(true)}
        onPointerOut={() => pointer(false)}
      />
    </>
  );
}

/**
 * The sun's scene (`T-M05-002`, S2.2, board frames 1–9): the day picked as one solid path with its
 * hours and the sun's disc on it, the other days as faint ghosts a tap makes the day, under the
 * calm sky every 3D view shares (`StudioCalmSky`).
 */
export const StudioSunSky = memo(function StudioSunSky({
  sun,
  path,
  ghosts,
  hours,
  hoursShown,
  pickDay,
  centre,
  radiusM: roomM,
  frame,
  free,
  clear,
  palette,
}: Omit<SunSkyShown, 'shade' | 'noon'> & {
  centre: { readonly east: number; readonly north: number };
  radiusM: number;
  /** The sun's view's frame (`StudioCameraRig`): the path is drawn as wide as that view holds. */
  frame: SunFrame | null;
  free: { readonly top: number; readonly bottom: number };
  clear: ClearGround | null;
  palette: ThemePalette;
}) {
  const size = useThree((three) => three.size);
  const radiusM = frame === null ? roomM : sunViewOf(frame, size, free, clear).radiusM;
  const at = (toward: TowardSun): [number, number, number] => [
    centre.east + toward[0] * radiusM,
    toward[1] * radiusM,
    -centre.north + toward[2] * radiusM,
  ];
  // biome-ignore lint/correctness/useExhaustiveDependencies: `at` reads only the centre and radius named here
  const points = useMemo(() => path.map(at), [path, centre.east, centre.north, radiusM]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `at` reads only the centre and radius named here
  const ghostPoints = useMemo(
    () => ghosts.map((ghost) => ({ day: ghost.day, points: ghost.path.map(at) })),
    [ghosts, centre.east, centre.north, radiusM],
  );
  const colour = palette['scene-sun-noon'];
  return (
    <>
      {ghostPoints.map((ghost) =>
        ghost.points.length < 2 ? null : (
          <GhostPath
            key={ghost.day}
            points={ghost.points}
            colour={colour}
            onPick={() => pickDay(ghost.day)}
          />
        ),
      )}
      {points.length < 2 ? null : (
        // Far out in the sky, the path is never taken by the ground's haze.
        <Line points={points} color={colour} lineWidth={PATH_PX} toneMapped={false} fog={false} />
      )}
      {sun === null ? null : (
        <SunDisc at={at(sun.toward)} radiusM={radiusM} warmth={sun.warmth} palette={palette} />
      )}
      {hours.map((hour) => (
        <Html
          key={hour.label}
          position={at(hour.toward)}
          center
          className="hg-sun-hour-at"
          zIndexRange={HOUR_LAYER}
        >
          <span className="hg-sun-hour">{hour.label}</span>
        </Html>
      ))}
      <HoursGiveWay shown={hoursShown} />
    </>
  );
});
