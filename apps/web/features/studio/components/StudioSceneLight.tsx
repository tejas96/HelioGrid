'use client';
import { type SceneLightView, sceneShadowBoxOf } from '@heliogrid/data/react';
import type { HeightGrid, RoofScene, ShadowBox } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useMemo } from 'react';
import { Color, Object3D } from 'three';
import type { SunSkyShown } from '../hooks/use-sun-sky';

/**
 * How far the sun's light stands from the shadows' middle: outside the whole scan it covers
 * (S2.5), so a low sun still lights the far side of the street.
 */
const SUN_DISTANCE_M = 240;
/**
 * How deep the shadows' box reaches either side of its middle along the sun's line: the whole scan
 * and its tallest building within it, and no more, so the shadow map's depth stays fine.
 */
const SHADOW_DEPTH_M = 200;
/**
 * How far a shadow's test is pushed off the face it lies on, in metres: no wavy band on a wall. At
 * least one of the shadow map's pixels on the ground, so a coarse map (a weak phone's 512 px over
 * 120 m) does not speckle every roof with its own shade.
 */
const SHADOW_NORMAL_BIAS = 0.03;
const normalBiasOf = (halfM: number, shadowMapPx: number) =>
  Math.max(SHADOW_NORMAL_BIAS, (2 * halfM) / shadowMapPx);

/** No scan to cast shadows over. */
const NO_GRIDS: readonly HeightGrid[] = [];

/**
 * Where the shadows fall (S2.5, H14): over the whole scan the sun's view casts, else round the
 * roofs as the picture scales them.
 */
export function useShadowBox(
  scene: RoofScene,
  scale: number,
  sunSky: Pick<SunSkyShown, 'shade'> | null,
): ShadowBox {
  const grids = sunSky?.shade.grids ?? NO_GRIDS;
  const lineUp = sunSky?.shade.lineUp ?? null;
  return useMemo(
    () => sceneShadowBoxOf(scene, scale, grids, lineUp),
    [scene, scale, grids, lineUp],
  );
}

/**
 * The light at full: the sky's fill and the sun's strength. The fill is low enough that a pale wall
 * in the sun and one in shade read as two faces, never both clipped to white; domain's
 * `sceneLightOf` gives the share of each by the sun's height, and keeps the sky's from going dark.
 */
const SKY_LIGHT = 0.8;
const SUN_LIGHT = 2.4;
/**
 * The sun's light from where the sun stands (`T-M05-002`, S2.3): warm and long when low, white when
 * high, a warm glow with no shadows once it sets; the sky's fill never lets the scene go black. Its
 * shadow map is as sharp as the view's detail allows; a new size is a new light, as three.js keeps
 * a map once made.
 */
export const StudioSunLight = memo(function StudioSunLight({
  light,
  palette,
  shadowMapPx,
  room,
  sunOpen,
  lidar,
}: {
  light: SceneLightView;
  palette: ThemePalette;
  shadowMapPx: number;
  /** Where the roofs stand and how far round them their shadows fall. */
  room: ShadowBox;
  /**
   * Shadows are cast only where they are what is shown — the sun's view and LiDAR. The picture
   * holds its own; elsewhere a cast shade over it is only ever a false one on some chips.
   */
  sunOpen: boolean;
  lidar: boolean;
}) {
  const casts = (sunOpen || lidar) && light.shadows;
  // The light looks at the roofs' middle: its shadow box is laid round them.
  const target = useMemo(() => new Object3D(), []);
  const [east, up, south] = light.toward;
  const half = room.halfM;
  const colour = new Color(palette['scene-mark']).lerp(
    new Color(palette[light.shadows ? 'scene-sun-dawn' : 'scene-sun-dusk']),
    light.warmth,
  );
  return (
    <>
      <hemisphereLight
        args={[palette['scene-sky'], palette['scene-ground'], SKY_LIGHT * light.sky]}
      />
      <primitive object={target} position={[room.east, 0, -room.north]} />
      <directionalLight
        position={[
          room.east + east * SUN_DISTANCE_M,
          up * SUN_DISTANCE_M,
          -room.north + south * SUN_DISTANCE_M,
        ]}
        target={target}
        intensity={SUN_LIGHT * light.sun}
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
