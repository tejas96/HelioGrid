'use client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useRepositories } from './context';
import { usePlainSky } from './plain-sky';

/**
 * The sky picture a studio opens on (`T-M05-002a`), fetched for this opening and dropped with it —
 * never kept — and, while a person picks it, Google's straight-down picture from the site's height
 * data in its place (`T-M05-002`, part g), for this opening alone. The sky picture stays read while
 * the straight-down one shows: the line-up is worked from it and Compare lays it under the photo,
 * and switching back asks Google nothing again.
 */
export function useSkyPicture(
  designId: string,
  ready: boolean,
  designKey: readonly unknown[],
  tenantId: string,
) {
  const repositories = useRepositories();
  const [straightDown, setStraightDown] = useState(false);
  const enabled = tenantId !== '' && ready;
  const plainSkyQuery = useQuery({
    queryKey: [...designKey, 'sky-picture', false],
    queryFn: ({ signal }) => repositories.studio.skyPicture(designId, signal),
    enabled,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
  const straightQuery = useQuery({
    queryKey: [...designKey, 'sky-picture', true],
    queryFn: ({ signal }) => repositories.studio.skyPicture(designId, signal, 'straight_down'),
    enabled: enabled && straightDown,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
  });
  /** The picture the ground shows: the straight-down one while it is picked. */
  const skyQuery = straightDown ? straightQuery : plainSkyQuery;
  return { skyQuery, plainSky: usePlainSky(plainSkyQuery), straightDown, setStraightDown };
}
