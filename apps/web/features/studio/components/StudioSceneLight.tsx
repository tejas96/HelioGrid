'use client';
import type { RoofScene, SunPosition } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useMemo } from 'react';
import { Color, MathUtils, Object3D } from 'three';

const RADIANS = MathUtils.DEG2RAD;

/** How far the sun's light stands from the roofs. */
const SUN_DISTANCE_M = 120;
/**
 * How deep the shadows' box reaches either side of the roofs along the sun's line: a tight depth
 * range keeps the shadow map's depth fine on every graphics chip, the site's tallest within it.
 */
const SHADOW_DEPTH_M = 80;
/**
 * The ground the sun's shadows cover: the roofs' own box with room for a tall roof's shadow round
 * it, within these, so the shadow map's pixels are spent on the house and its walls stay smooth.
 */
const SHADOW_HALF_MIN_M = 12;
const SHADOW_HALF_MAX_M = 60;
const SHADOW_ROOM_M = 4;
/**
 * How far a shadow's test is pushed off the face it lies on, in metres: no wavy band on a wall. At
 * least one of the shadow map's pixels on the ground, so a coarse map (a weak phone's 512 px over
 * 120 m) does not speckle every roof with its own shade.
 */
const SHADOW_NORMAL_BIAS = 0.03;
const normalBiasOf = (halfM: number, shadowMapPx: number) =>
  Math.max(SHADOW_NORMAL_BIAS, (2 * halfM) / shadowMapPx);

/** The roofs' ground and their tallest top: where the sun's shadows fall, and how far round. */
export function shadowRoomOf(scene: RoofScene, scale: number) {
  const points = scene.prisms.flatMap((prism) => prism.outer);
  if (points.length === 0) return { east: 0, north: 0, halfM: SHADOW_HALF_MAX_M };
  const easts = points.map((point) => point.east * scale);
  const norths = points.map((point) => point.north * scale);
  const west = Math.min(...easts);
  const east = Math.max(...easts);
  const south = Math.min(...norths);
  const north = Math.max(...norths);
  const tallest = Math.max(0, ...scene.prisms.map((prism) => prism.topM));
  const halfM = Math.hypot(east - west, north - south) / 2 + tallest + SHADOW_ROOM_M;
  return {
    east: (west + east) / 2,
    north: (south + north) / 2,
    halfM: Math.min(SHADOW_HALF_MAX_M, Math.max(SHADOW_HALF_MIN_M, halfM)),
  };
}

/**
 * The light: the sky's fill and the sun's strength. The fill is low enough that a pale wall in the
 * sun and one in shade read as two faces, never both clipped to white.
 */
const SKY_LIGHT = 0.6;
const SUN_LIGHT = 2.4;
/** Under this the sun's light warms toward sunrise's and sunset's colour. */
const WARM_BELOW_DEG = 18;
/**
 * The sun's light from where the sun stands, casting soft shadows over the site. Its shadow map
 * is as sharp as the view's detail allows; a new size is a new light, as three.js keeps a map once made.
 */
export const StudioSunLight = memo(function StudioSunLight({
  sun,
  palette,
  shadowMapPx,
  room,
  sunOpen,
  lidar,
}: {
  sun: SunPosition;
  palette: ThemePalette;
  shadowMapPx: number;
  /** Where the roofs stand and how far round them their shadows fall. */
  room: ReturnType<typeof shadowRoomOf>;
  /**
   * Shadows are cast only where they are what is shown — the sun's view and LiDAR. The picture
   * holds its own; elsewhere a cast shade over it is only ever a false one on some chips.
   */
  sunOpen: boolean;
  lidar: boolean;
}) {
  const casts = sunOpen || lidar;
  // The light looks at the roofs' middle: its shadow box is laid round them.
  const target = useMemo(() => new Object3D(), []);
  const azimuth = sun.azimuthDegrees * RADIANS;
  const elevation = sun.elevationDegrees * RADIANS;
  const across = Math.cos(elevation) * SUN_DISTANCE_M;
  const half = room.halfM;
  const warmth = 1 - Math.min(1, Math.max(0, sun.elevationDegrees / WARM_BELOW_DEG));
  const colour = new Color(palette['scene-mark']).lerp(
    new Color(palette['scene-sun-dawn']),
    warmth,
  );
  return (
    <>
      <hemisphereLight args={[palette['scene-sky'], palette['scene-ground'], SKY_LIGHT]} />
      <primitive object={target} position={[room.east, 0, -room.north]} />
      <directionalLight
        position={[
          room.east + Math.sin(azimuth) * across,
          Math.sin(elevation) * SUN_DISTANCE_M,
          -room.north - Math.cos(azimuth) * across,
        ]}
        target={target}
        intensity={SUN_LIGHT}
        color={colour}
        castShadow={casts}
        shadow-mapSize={[shadowMapPx, shadowMapPx]}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={SUN_DISTANCE_M - SHADOW_DEPTH_M}
        shadow-camera-far={SUN_DISTANCE_M + SHADOW_DEPTH_M}
        shadow-bias={-0.0004}
        shadow-normalBias={normalBiasOf(half, shadowMapPx)}
      />
    </>
  );
});
