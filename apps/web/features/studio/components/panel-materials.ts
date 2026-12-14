'use client';
import type { PanelRowShown } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  DoubleSide,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three';
import {
  glassTextureOf,
  type PanelGlass,
  panelBoxOf,
  panelFaceOf,
  plainBoxOf,
} from './panel-meshes';
import { SLAB_OUTWARD } from './panel-slabs';
import { castDepthOf } from './sun-shadow-filter';

/** What the panels are drawn with (`T-M05-004`, plan §10): the glass of each look, the marks, and the one shape of each part. */

/** The mark on a panel that no longer fits lets its glass show through. */
const CUT_OPACITY = 0.62;

/** A gap up to this wide between two panels is closed in their shadow, in metres. */
const CLOSED_GAP_M = 0.06;
/** How far two panels' shadows run into each other, in metres, so no line of light stays between. */
const CAST_OVERLAP_M = 0.005;

/** A panel casts past its edges: each a unit box its own matrix sets to its size, or a whole slab. */
const CAST_PAST = {
  each: 'transformed.xz += sign( position.xz ) * hgPastM / vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );',
  slab: `transformed += ${SLAB_OUTWARD} * hgPastM;`,
} as const;

/**
 * The shadow pass of some rows of panels. A narrow gap between two panels is about a pixel of the
 * shadow map: left open, its line of light breaks into a row of dots. So each panel casts half the
 * rows' widest narrow gap past its edges, and a row's shadow is whole. A wide gap stays open: the map
 * draws its light.
 */
export function usePanelDepth(
  rows: readonly PanelRowShown[],
  drawn: keyof typeof CAST_PAST,
): Material {
  const pastM = rows.reduce(
    (past, { gapM }) => (gapM > CLOSED_GAP_M ? past : Math.max(past, gapM / 2 + CAST_OVERLAP_M)),
    0,
  );
  // One material while the gap is slid: only its number moves, never its shader.
  const { material, past } = useMemo(() => {
    const made = { material: castDepthOf(), past: { value: 0 } };
    made.material.onBeforeCompile = (shader) => {
      shader.uniforms.hgPastM = made.past;
      const outward = drawn === 'slab' ? `attribute vec3 ${SLAB_OUTWARD};\n` : '';
      shader.vertexShader = `uniform float hgPastM;\n${outward}`.concat(
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n\t${CAST_PAST[drawn]}`,
        ),
      );
    };
    made.material.customProgramCacheKey = () => `panel-depth:${drawn}`;
    return made;
  }, [drawn]);
  useLayoutEffect(() => {
    past.value = pastM;
  }, [past, pastM]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}

/** The glass of one look, and what stands round it, made once for the palette. */
export function usePanelMaterials(palette: ThemePalette) {
  const made = useMemo(() => {
    const texture = (glass: PanelGlass) => glassTextureOf(glass, palette);
    const placed = texture('real');
    const above = texture('flat');
    const offered = texture('offer');
    // The same pictures, each repeated along a slab.
    const slabs = [placed, above, offered].map((each) => {
      const repeated = each.clone();
      repeated.wrapS = RepeatWrapping;
      repeated.wrapT = RepeatWrapping;
      return repeated;
    });
    return {
      textures: [placed, above, offered, ...slabs],
      realSlab: new MeshStandardMaterial({
        map: slabs[0],
        roughness: 0.28,
        metalness: 0.25,
        side: DoubleSide,
      }),
      flatSlab: new MeshBasicMaterial({ map: slabs[1], transparent: true, toneMapped: false }),
      offerSlab: new MeshBasicMaterial({
        map: slabs[2],
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        side: DoubleSide,
      }),
      // The box has no back (`panelBoxOf`), and three.js casts a shadow from the back faces alone
      // unless told otherwise: the panel would cast its thin sides only, as a row of dots.
      real: [
        new MeshStandardMaterial({
          map: placed,
          roughness: 0.28,
          metalness: 0.25,
          shadowSide: DoubleSide,
        }),
        new MeshStandardMaterial({
          color: palette['scene-panel-frame'],
          roughness: 0.45,
          metalness: 0.25,
          shadowSide: DoubleSide,
        }),
      ],
      // Drawn with the things' fills, in order: an opaque one is always drawn before them.
      flat: new MeshBasicMaterial({ map: above, transparent: true, toneMapped: false }),
      offer: new MeshBasicMaterial({
        map: offered,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      frame: new MeshStandardMaterial({
        color: palette['scene-panel-frame'],
        roughness: 0.6,
        metalness: 0.2,
      }),
      cut: new MeshBasicMaterial({
        color: palette['scene-bad'],
        transparent: true,
        opacity: CUT_OPACITY,
        depthWrite: false,
        toneMapped: false,
      }),
      shut: new MeshBasicMaterial({
        color: palette['scene-setback'],
        transparent: true,
        opacity: CUT_OPACITY,
        depthWrite: false,
        toneMapped: false,
      }),
      foot: new MeshStandardMaterial({ color: palette['scene-roof-concrete'], roughness: 0.95 }),
    };
  }, [palette]);
  useEffect(
    () => () => {
      const { textures, real, ...others } = made;
      for (const each of [...textures, ...real, ...Object.values(others)]) each.dispose();
    },
    [made],
  );
  return made;
}

/** The one shape of a panel, of its face alone, and of a leg. */
export function usePanelShapes() {
  const shapes = useMemo(
    () => ({ box: panelBoxOf(), face: panelFaceOf(), plain: plainBoxOf() }),
    [],
  );
  useEffect(
    () => () => {
      for (const shape of Object.values(shapes)) shape.dispose();
    },
    [shapes],
  );
  return shapes;
}
