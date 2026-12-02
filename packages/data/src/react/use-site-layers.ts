'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import { heightKeyOf } from '@heliogrid/domain';
import { siteGridsOf } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { heightLayersOf } from './site-surface';

/**
 * The site data's grids as the studio's views read them, each made once for the data: the grids
 * read back, the layers the height view draws, and the Heights key's two ends.
 */
export function useSiteLayers(data: SiteDataWire | null) {
  // Every area's grids, read back once: the sun's shadows and LiDAR's scan read them, and the
  // Heights key reads the sharp ones.
  const grids = useMemo(
    () => (data === null ? null : siteGridsOf(data.areas, data.buildings)),
    [data],
  );
  const layers = useMemo(() => (grids === null ? [] : heightLayersOf(grids)), [grids]);
  const key = useMemo(() => {
    const sharp = layers.filter((layer) => layer.skip === null);
    return heightKeyOf(sharp.flatMap((layer) => Array.from(layer.grid.heights)));
  }, [layers]);
  return { grids, layers, key };
}
