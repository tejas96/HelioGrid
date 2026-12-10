'use client';
import { roofsOffBuildingOf, type StudioDocument } from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import type { useSiteData } from './use-site-data';

/**
 * The roofs the map reads off their buildings, by id (`roofsOffBuildingOf`): `null` until the map
 * has read the roofs once. While it reads them again — a roof moved, the line-up changed — what it
 * said last stands, so the foot's note never blinks nor says what reads at an old line-up said.
 */
export function useRoofsOff(
  document: StudioDocument | null,
  site: Pick<ReturnType<typeof useSiteData>, 'read' | 'reads' | 'readsCurrent'>,
): readonly string[] | null {
  const { read, reads } = site;
  const google = read.kind === 'ready' && read.value.source === 'google_solar';
  const reading = read.kind === 'loading' || (google && !site.readsCurrent);
  const fresh = useMemo(
    () => (document === null || reading ? null : roofsOffBuildingOf(document, reads)),
    [document, reading, reads],
  );
  const [last, setLast] = useState<readonly string[] | null>(null);
  if (fresh !== null && fresh.join() !== last?.join()) setLast(fresh);
  return last;
}
