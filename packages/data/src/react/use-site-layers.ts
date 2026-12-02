'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import { heightKeyOf } from '@heliogrid/domain';
import { siteGridsOf } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import type { ShadeLayer } from './site-layer';
import { shadeLayersOf } from './site-shade-cells';
import { heightLayersOf } from './site-surface';

/**
 * The site data's grids as the studio's views read them, each made once for the data: the grids
 * read back, the layers the height view draws, those layers as the sun's shadows read them, and
 * the Heights key's two ends.
 */
export function useSiteLayers(data: SiteDataWire | null) {
  // Every area's grids, read back once: the sun's shadows and LiDAR's scan read them, and the
  // Heights key reads the sharp ones.
  const grids = useMemo(
    () => (data === null ? null : siteGridsOf(data.areas, data.buildings)),
    [data],
  );
  const layers = useMemo(() => (grids === null ? [] : heightLayersOf(grids)), [grids]);
  // The grids as the 3D view's shadows read them (I4), their buildings made into clean blocks:
  // worked only once the sun's scene asks, then kept for this data.
  const shadeLayers = useMemo(() => {
    let made: readonly ShadeLayer[] | undefined;
    return (): readonly ShadeLayer[] => {
      made ??= shadeLayersOf(layers, grids?.buildings ?? []);
      return made;
    };
  }, [layers, grids]);
  const key = useMemo(() => {
    const sharp = layers.filter((layer) => layer.skip === null);
    return heightKeyOf(sharp.flatMap((layer) => Array.from(layer.grid.heights)));
  }, [layers]);
  return { grids, layers, shadeLayers, key };
}
