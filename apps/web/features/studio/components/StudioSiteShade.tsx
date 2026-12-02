'use client';
import type { ShadeLayer } from '@heliogrid/data/react';
import { type DrawnCuts, shadeCutsFor } from '@heliogrid/data/react/studio';
import type { SiteLineUp } from '@heliogrid/domain';
import { memo, useEffect, useMemo } from 'react';
import { DoubleSide, type WebGLProgramParametersWithUniforms } from 'three';
import type { ClearGround } from './camera-limits';
import { PictureShadeMaterial } from './PictureShadeMaterial';
import { RECEIVE_ONLY_DEPTH } from './shadow-receive-only';
import { siteCatcherGeometry, siteShadeGeometry } from './site-shade-geometry';

/** The shadow catcher's reach each way from the pin, and its lift over the picture. */
const CATCHER_REACH_M = 120;
const CATCHER_LIFT_M = 0.04;
/** The lift as the catcher's shader writes it: a float, never an integer. */
const CATCHER_LIFT_GLSL = CATCHER_LIFT_M.toFixed(2);

/** One grid's clean columns cast into the scene's shadows, never drawn. */
function Caster({
  layer,
  drawn,
  lineUp,
}: {
  layer: ShadeLayer;
  drawn: DrawnCuts;
  lineUp: SiteLineUp;
}) {
  // A grid no drawn roof can cut takes the same cuts each time: its mesh is kept while roofs move.
  const cuts = shadeCutsFor(layer, drawn, lineUp);
  const geometry = useMemo(() => siteShadeGeometry(layer, cuts, lineUp), [layer, cuts, lineUp]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow>
      <meshBasicMaterial colorWrite={false} depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}

/** Past the picture's sharp ground its edge fades out: the shade on it fades out over this far. */
const EDGE_FADE_M = 12;
const glsl = (metres: number) => metres.toFixed(2);

/**
 * Draws the catcher flat on the picture while its shadows are tested where it stands: the picture
 * is a view straight down, so a top it shows sits under the shade that falls on that top. Shade is
 * drawn on the picture alone: past its sharp ground it fades out with the picture's own edge, so a
 * far neighbour's shadow never lies on the empty stage round it.
 */
function onPicture(clear: ClearGround | null) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vOnGround;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
    gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed.x, ${CATCHER_LIFT_GLSL}, transformed.z, 1.0);
    vOnGround = vec2(transformed.x, -transformed.z);`,
      );
    if (clear === null) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vOnGround;')
      .replace(
        '#include <tonemapping_fragment>',
        `vec2 past = max(max(vec2(${glsl(clear.west)}, ${glsl(clear.south)}) - vOnGround, vOnGround - vec2(${glsl(clear.east)}, ${glsl(clear.north)})), vec2(0.0));
    gl_FragColor.a *= 1.0 - smoothstep(0.0, ${glsl(EDGE_FADE_M)}, max(past.x, past.y));
    #include <tonemapping_fragment>`,
      );
  };
}

/**
 * The see-through catcher over the picture (`T-M05-002`, part g), which draws only shade — the
 * photo takes no light of its own. It stands at the clean blocks' heights, so a neighbour's top on
 * the picture is never darkened by its own building standing over it; past the map, the ground.
 */
function Catcher({
  layers,
  lineUp,
  clear,
}: {
  layers: readonly ShadeLayer[];
  lineUp: SiteLineUp;
  clear: ClearGround | null;
}) {
  const geometry = useMemo(
    () => siteCatcherGeometry(layers, lineUp, CATCHER_REACH_M),
    [layers, lineUp],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  // three.js keeps a compiled shader by its key: the picture's ground is written into this one.
  const edge = clear === null ? 'none' : [clear.west, clear.south, clear.east, clear.north].join();
  const patch = useMemo(() => onPicture(clear), [clear]);
  return (
    <mesh
      geometry={geometry}
      receiveShadow
      customDepthMaterial={RECEIVE_ONLY_DEPTH}
      frustumCulled={false}
    >
      <PictureShadeMaterial
        key={edge}
        onBeforeCompile={patch}
        customProgramCacheKey={() => `site-shade:${edge}`}
      />
    </mesh>
  );
}

/**
 * The whole site's shadows while the sun is shown (`T-M05-002`, part g, board G9, I4): the site's
 * clean blocks as casters — every grid's, so a far neighbour shades the roofs as the shade model
 * says it does — and the catcher that draws their shade and the model's on the picture.
 */
export const StudioSiteShade = memo(function StudioSiteShade({
  layers,
  drawn,
  lineUp,
  clear,
}: {
  layers: readonly ShadeLayer[];
  /** The drawn roofs: the model casts their shadows. */
  drawn: DrawnCuts;
  /** Where the person lined the map up: its shadows fall from there. */
  lineUp: SiteLineUp;
  /** The picture's sharp ground: shade is drawn on the picture alone. `null` with no picture. */
  clear: ClearGround | null;
}) {
  return (
    <>
      {layers.map((layer, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the site's grids keep their order
        <Caster key={index} layer={layer} drawn={drawn} lineUp={lineUp} />
      ))}
      <Catcher layers={layers} lineUp={lineUp} clear={clear} />
    </>
  );
});
