'use client';
import type { ThemePalette } from '@heliogrid/theme';
import { useEffect, useMemo } from 'react';
import { DoubleSide, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping } from 'three';
import {
  glassTextureOf,
  type PanelGlass,
  panelBoxOf,
  panelFaceOf,
  plainBoxOf,
} from './panel-meshes';

/** What the panels are drawn with (`T-M05-004`, plan §10): the glass of each look, the marks, and the one shape of each part. */

/** The mark on a panel that no longer fits lets its glass show through. */
const CUT_OPACITY = 0.62;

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
      real: [
        new MeshStandardMaterial({ map: placed, roughness: 0.28, metalness: 0.25 }),
        new MeshStandardMaterial({
          color: palette['scene-panel-frame'],
          roughness: 0.45,
          metalness: 0.25,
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
