'use client';
import type { ThemePalette } from '@heliogrid/theme';
import { useThree } from '@react-three/fiber';
import { memo, useLayoutEffect, useMemo } from 'react';
import { BackSide, Color } from 'three';
import type { SunSkyShown } from '../hooks/use-sun-sky';

/**
 * The sky's dome: inside the camera's far plane (3 km), past the haze. The sky is drawn first and
 * under everything — the picture on the ground writes no depth, so it must come after.
 */
const SKY_DISTANCE = 1_500;
const SKY_ORDER = -10;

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

/**
 * The sky's dome from its horizon colour up to its zenith colour, drawn first and under everything.
 * Its colours are set in place: a sky that changes with the sun never makes a new material (B2).
 */
function SkyDome({ horizon, zenith }: { horizon: Color; zenith: Color }) {
  const invalidate = useThree((three) => three.invalidate);
  const uniforms = useMemo(
    () => ({
      uHorizon: { value: new Color() },
      uZenith: { value: new Color() },
      uRise: { value: CALM_SKY_RISE },
    }),
    [],
  );
  useLayoutEffect(() => {
    uniforms.uHorizon.value.copy(horizon);
    uniforms.uZenith.value.copy(zenith);
    invalidate();
  }, [uniforms, horizon, zenith, invalidate]);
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
}

export const StudioCalmSky = memo(function StudioCalmSky({ palette }: { palette: ThemePalette }) {
  const { horizon, zenith } = useMemo(() => calmSkyOf(palette), [palette]);
  return <SkyDome horizon={horizon} zenith={zenith} />;
});

/**
 * The sky by the hour (`T-M05-002`, S2.3, R17): between two of the day's skies — dawn's warm one,
 * the day's, dusk's, night's (`scene-sky-*`) — by domain's share for the true sun's height.
 */
export function daySkyOf(
  sky: NonNullable<SunSkyShown['now']['sky']>,
  palette: ThemePalette,
): { readonly horizon: Color; readonly zenith: Color } {
  const at = (part: 'horizon' | 'zenith') =>
    new Color(palette[`scene-sky-${sky.from}-${part}`]).lerp(
      new Color(palette[`scene-sky-${sky.to}-${part}`]),
      sky.share,
    );
  return { horizon: at('horizon'), zenith: at('zenith') };
}

export const StudioDaySky = memo(function StudioDaySky({
  sky,
  palette,
}: {
  sky: NonNullable<SunSkyShown['now']['sky']>;
  palette: ThemePalette;
}) {
  const { horizon, zenith } = useMemo(() => daySkyOf(sky, palette), [sky, palette]);
  return <SkyDome horizon={horizon} zenith={zenith} />;
});

/**
 * The sky over a 3D view: by the hour while the sun shows, else the calm one every 3D view shares;
 * none straight down, nor in LiDAR, which stays dark.
 */
export function StudioSceneSky({
  shown,
  sky,
  palette,
}: {
  shown: boolean;
  sky: SunSkyShown['now']['sky'] | null;
  palette: ThemePalette;
}) {
  if (!shown) return null;
  return sky === null ? (
    <StudioCalmSky palette={palette} />
  ) : (
    <StudioDaySky sky={sky} palette={palette} />
  );
}

/**
 * The colour behind the scene and the haze's: dark while LiDAR is on or the picture comes, the
 * page straight down, the sky's horizon in every other view — so where the sun shows the street
 * melts into its own sky, with no ring and no ridge (R12, R23).
 */
export function stageColourOf(
  palette: ThemePalette,
  dark: boolean,
  top: boolean,
  sky: SunSkyShown['now']['sky'] | null,
): string {
  if (dark) return palette['scene-shade'];
  if (top) return palette.canvas;
  const horizon = sky === null ? calmSkyOf(palette).horizon : daySkyOf(sky, palette).horizon;
  return `#${horizon.getHexString()}`;
}

/**
 * The colour behind the scene and the haze's, set in place on the scene's own background and fog:
 * a stage that follows the sky through a dawn or a dusk makes no new object each frame (B2).
 */
export function StageColour({ colour }: { colour: string }) {
  const scene = useThree((three) => three.scene);
  const invalidate = useThree((three) => three.invalidate);
  useLayoutEffect(() => {
    if (scene.background instanceof Color) scene.background.set(colour);
    scene.fog?.color.set(colour);
    invalidate();
  }, [scene, colour, invalidate]);
  return null;
}
