'use client';
import type { TowardSun } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Html, Line } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { memo, useMemo } from 'react';
import { BackSide, Color } from 'three';
import type { SunSkyShown } from '../hooks/use-sun-sky';
import type { ClearGround } from './camera-limits';
import { fitMiddle, fitSpread, type SceneFit, type SunFrame, sunViewOf } from './camera-poses';

/**
 * The sky's dome: inside the camera's far plane (3 km), past the haze. The sky is drawn first and
 * under everything — the picture on the ground writes no depth, so it must come after.
 */
const SKY_DISTANCE = 1_500;
const SKY_ORDER = -10;
/** The sun's disc, as a share of the path's radius. */
const DISC = 0.03;
/** The day picked: one solid path, thick; the other days: thin and faint (R14, R15). */
const PATH_PX = 3.5;
const GHOST_PX = 2;
const GHOST_SEEN = 0.42;
/** A finger's reach along a ghost path, in CSS pixels: a tap on it picks its day (rule S1). */
const GHOST_TOUCH_PX = 44;
const DISC_SEGMENTS = 24;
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
 * The calm sky over every view but the top (`T-M05-002a`): the scene's sky at the horizon, deeper
 * toward the zenith, both leaning to the page's colour so it sits in light and in dark. The far
 * ground fades into its horizon colour (the haze's), so ground and sky meet with no edge.
 */
const ZENITH_TO_LINE = 0.45;
const SKY_TO_PAGE = 0.35;
export function calmSkyOf(palette: ThemePalette): {
  readonly horizon: Color;
  readonly zenith: Color;
} {
  const page = new Color(palette.canvas);
  const horizon = new Color(palette['scene-sky']).lerp(page, SKY_TO_PAGE);
  const zenith = new Color(palette['scene-sky'])
    .lerp(new Color(palette['scene-line']), ZENITH_TO_LINE)
    .lerp(page, SKY_TO_PAGE);
  return { horizon, zenith };
}

/** The sky's dome: a gradient up from the horizon, drawn first and under everything. */
const CALM_SKY_SEGMENTS = 32;
/** How high above the horizon, as the sine of the angle, the sky reaches its zenith colour. */
const CALM_SKY_RISE = 0.6;
const CALM_SKY_VERTEX = `
varying vec3 vSeen;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vSeen = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const CALM_SKY_FRAGMENT = `
uniform vec3 uHorizon;
uniform vec3 uZenith;
uniform float uRise;
varying vec3 vSeen;
void main() {
  float up = clamp(normalize(vSeen).y / uRise, 0.0, 1.0);
  gl_FragColor = vec4(mix(uHorizon, uZenith, smoothstep(0.0, 1.0, up)), 1.0);
  #include <colorspace_fragment>
}`;

export const StudioCalmSky = memo(function StudioCalmSky({ palette }: { palette: ThemePalette }) {
  const uniforms = useMemo(() => {
    const { horizon, zenith } = calmSkyOf(palette);
    return {
      uHorizon: { value: horizon },
      uZenith: { value: zenith },
      uRise: { value: CALM_SKY_RISE },
    };
  }, [palette]);
  return (
    <mesh renderOrder={SKY_ORDER} frustumCulled={false}>
      <sphereGeometry args={[SKY_DISTANCE, CALM_SKY_SEGMENTS, CALM_SKY_SEGMENTS]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={CALM_SKY_VERTEX}
        fragmentShader={CALM_SKY_FRAGMENT}
        side={BackSide}
        depthWrite={false}
        fog={false}
        toneMapped={false}
      />
    </mesh>
  );
});

/**
 * Each frame, an hour mark that covers a roof's label on the screen gives way (rule S2): the page
 * measures the marks and the labels, the data's rule decides.
 */
function HoursGiveWay({ shown }: { shown: SunSkyShown['hoursShown'] }) {
  const canvas = useThree((three) => three.gl.domElement);
  useFrame(() => {
    const root = canvas.closest('.hg-studio');
    if (root === null) return;
    const hours = Array.from(root.querySelectorAll<HTMLElement>('.hg-sun-hour'));
    if (hours.length === 0) return;
    const boxOf = (node: Element) => node.getBoundingClientRect();
    const labels = Array.from(root.querySelectorAll('.hg-roof-marks .hg-roof-at > *'), boxOf);
    const keep = shown(hours.map(boxOf), labels);
    hours.forEach((hour, index) => {
      const gone = String(keep[index] === false);
      if (hour.dataset.gone !== gone) hour.dataset.gone = gone;
    });
  });
  return null;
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
  const pick = (event: ThreeEvent<MouseEvent>) => {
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
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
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
        <mesh position={at(sun.toward)}>
          <sphereGeometry args={[radiusM * DISC, DISC_SEGMENTS, DISC_SEGMENTS]} />
          <meshBasicMaterial color={palette['scene-sun-disc']} toneMapped={false} fog={false} />
        </mesh>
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
