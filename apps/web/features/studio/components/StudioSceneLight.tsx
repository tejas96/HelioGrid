'use client';
import {
  type SceneLightView,
  type SceneShadowMap,
  sceneShadowBoxOf,
  sceneShadowMapOf,
} from '@heliogrid/data/react';
import type { GroundBox, GroundSeen, RoofScene, ShadowBox } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { useFrame } from '@react-three/fiber';
import { memo, useMemo, useState } from 'react';
import { type Camera, Color, MathUtils, Object3D, PerspectiveCamera, Vector3 } from 'three';

/**
 * How far a shadow's test is pushed off the face it lies on, in metres: no wavy band on a wall. At
 * least one of the shadow map's pixels on the ground, so a coarse map (a weak phone's 512 px over
 * 120 m) does not speckle every roof with its own shade; and at least the grain of the map's depth,
 * which a map fitted tight round one roof still has over its whole reach toward the sun (C7).
 */
const SHADOW_NORMAL_BIAS = 0.03;
/** The shadow map tells this many depths apart over its reach. */
const DEPTH_STEPS = 4096;
const normalBiasOf = (halfM: number, shadowMapPx: number, depthM: number) =>
  Math.max(SHADOW_NORMAL_BIAS, (2 * halfM) / shadowMapPx, depthM / DEPTH_STEPS);

/**
 * Where the shadows fall (S2.5, H14): over the scan's ground while the scan shows, in LiDAR, with
 * the time strip open or not; else round the roofs as the picture scales them.
 */
export function useShadowBox(
  scene: RoofScene,
  scale: number,
  scanGround: GroundBox | null,
): ShadowBox {
  return useMemo(() => sceneShadowBoxOf(scene, scale, scanGround), [scene, scale, scanGround]);
}

/** A view that looks this near the horizon shows ground without end: the whole box is lit. */
const LEVEL_VIEW = 0.05;

/**
 * The ground the camera looks at (C7): where its middle line meets the ground, and how far round
 * that the view shows. `null` for a view along the ground.
 */
function groundSeenOf(camera: Camera, way: Vector3): GroundSeen | null {
  camera.getWorldDirection(way);
  if (!(camera instanceof PerspectiveCamera) || way.y > -LEVEL_VIEW) return null;
  const far = -camera.position.y / way.y;
  const half = Math.tan(MathUtils.degToRad(camera.fov) / 2);
  const wide = Math.max(1, camera.aspect);
  return {
    east: camera.position.x + way.x * far,
    north: -(camera.position.z + way.z * far),
    // Across the view the ground shown grows with the view's width; along it, with how flat it looks.
    radiusM: far * half * Math.max(wide, 1 / -way.y),
  };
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
 * high, its shadows fading out as it comes down to the horizon, a warm glow once it sets; the sky's fill never lets the scene go black. Its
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
  // The sun casts while it is up; how deep its shadows are is the light's own share (`shade`),
  // which fades to none toward the horizon — on the picture, the roofs and the scan alike — so
  // nothing snaps off at the end of the day line and a play never switches the casting.
  const casts = (sunOpen || lidar) && light.up;
  // The shadow map is spent on the part of its box the view shows (C7): sharp on the roof the
  // person is close on, the whole box from far. The box moves in steps, so this sets state only
  // now and then, never each frame.
  const [fitted, setFitted] = useState<SceneShadowMap>(() => sceneShadowMapOf(room, null, null));
  const way = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    setFitted((now) => sceneShadowMapOf(room, casts ? groundSeenOf(camera, way) : null, now));
  });
  // A new box of the scene's own (the scan shown, a roof moved) is the box at once.
  const map = fitted.box.halfM > room.halfM ? sceneShadowMapOf(room, null, null) : fitted;
  const { box } = map;
  // The light looks at the box's middle: its shadows are laid round it.
  const target = useMemo(() => new Object3D(), []);
  const [east, up, south] = light.toward;
  // The shadow camera faces the sun: at a slant bearing the ground's square needs √2 its half each
  // way, or its corners fall outside the shadow map. How far off the light stands and how deep its
  // shadows reach come from the box, so the corners of a wide site are never cut and a far
  // neighbour toward the sun still casts.
  const half = box.halfM * Math.SQRT2;
  const colour = new Color(palette['scene-mark']).lerp(
    new Color(palette[light.up ? 'scene-sun-dawn' : 'scene-sun-dusk']),
    light.warmth,
  );
  return (
    <>
      <hemisphereLight
        args={[palette['scene-sky'], palette['scene-ground'], SKY_LIGHT * light.sky]}
      />
      <primitive object={target} position={[box.east, 0, -box.north]} />
      <directionalLight
        position={[
          box.east + east * map.distanceM,
          up * map.distanceM,
          -box.north + south * map.distanceM,
        ]}
        target={target}
        intensity={SUN_LIGHT * light.sun}
        color={colour}
        castShadow={casts}
        shadow-intensity={light.shade}
        shadow-mapSize={[shadowMapPx, shadowMapPx]}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={map.nearM}
        shadow-camera-far={map.farM}
        shadow-bias={-0.0004}
        shadow-normalBias={normalBiasOf(half, shadowMapPx, map.farM - map.nearM)}
      />
    </>
  );
});
