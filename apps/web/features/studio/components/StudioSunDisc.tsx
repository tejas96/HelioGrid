'use client';
import type { ThemePalette } from '@heliogrid/theme';
import { Billboard } from '@react-three/drei';
import { useMemo } from 'react';
import { AdditiveBlending, Color } from 'three';

/** The sun's disc, and its glow round it, as shares of the path's radius. */
const DISC = 0.035;
const GLOW = 0.62;
const DISC_SEGMENTS = 24;
/**
 * The glow: a soft round fade, brightest at the middle and gone at its edge, tinted by the sun's
 * colour and added to the sky behind it.
 */
const GLOW_VERTEX = `
varying vec2 vAt;
void main() {
  vAt = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const GLOW_FRAGMENT = `
uniform vec3 uColour;
varying vec2 vAt;
void main() {
  float out_ = length(vAt);
  float core = 1.0 - smoothstep(0.0, 0.2, out_);
  float halo = pow(max(0.0, 1.0 - out_), 2.6);
  gl_FragColor = vec4(uColour * (0.9 * core + 0.75 * halo), 1.0);
  #include <colorspace_fragment>
}`;

/** A real sun (R13): a bright disc with a soft glow, warm near the horizon, white when high. */
export function SunDisc({
  at,
  radiusM,
  warmth,
  palette,
}: {
  at: [number, number, number];
  radiusM: number;
  warmth: number;
  palette: ThemePalette;
}) {
  const colour = useMemo(
    () => new Color(palette['scene-sun-disc']).lerp(new Color(palette['scene-sun-dawn']), warmth),
    [palette, warmth],
  );
  const uniforms = useMemo(
    () => ({
      uColour: {
        value: new Color(palette['scene-sun-noon']).lerp(
          new Color(palette['scene-sun-dawn']),
          warmth,
        ),
      },
    }),
    [palette, warmth],
  );
  const glow = radiusM * GLOW;
  return (
    <group position={at}>
      <Billboard>
        <mesh>
          <planeGeometry args={[glow, glow]} />
          <shaderMaterial
            uniforms={uniforms}
            vertexShader={GLOW_VERTEX}
            fragmentShader={GLOW_FRAGMENT}
            blending={AdditiveBlending}
            depthWrite={false}
            transparent
            toneMapped={false}
            fog={false}
          />
        </mesh>
      </Billboard>
      <mesh>
        <sphereGeometry args={[radiusM * DISC, DISC_SEGMENTS, DISC_SEGMENTS]} />
        <meshBasicMaterial color={colour} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}
