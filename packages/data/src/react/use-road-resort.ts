'use client';
import type { RoadEvent, RoadPhotos } from '@heliogrid/domain';
import { useEffect, useRef } from 'react';
import type { RoadPhotoFound } from './road-screen-view';
import { useStableMoves } from './stable-moves';

/**
 * The road view's photos, kept as found (`use-road-view.ts`): the provider is asked once per
 * opening of the design, so when the house they were sorted round changes — the first roof drawn,
 * or the last one gone — the same photos are sorted again round the house as it is now. No new
 * search, so the viewer open stays and no photo is paid for again.
 */
export function useRoadResort(input: {
  /** The road view is open: the house it sorts round is read then. */
  readonly open: boolean;
  /** No roof stands: the photos are sorted round the site's pin. */
  readonly roofless: boolean;
  readonly photos: RoadPhotos;
  /** The pick of a photo for each side, round the house as it is now. */
  readonly sort: (photos: readonly RoadPhotoFound[]) => Extract<RoadEvent, { kind: 'photos' }>;
  readonly act: (event: RoadEvent) => void;
}): { readonly found: (photos: readonly RoadPhotoFound[]) => void } {
  const { open, roofless } = input;
  const seen = useRef<{ photos: readonly RoadPhotoFound[]; roofless: boolean } | null>(null);
  const moves = useStableMoves({
    found: (photos: readonly RoadPhotoFound[]) => {
      seen.current = { photos, roofless: input.roofless };
      input.act(input.sort(photos));
    },
    resort: (now: boolean) => {
      const was = seen.current;
      // Only photos in hand are sorted again: a failed search keeps its Try again, and a search
      // under way is not cut short by the old answer.
      const held = input.photos.kind === 'found' || input.photos.kind === 'none';
      if (was === null || was.roofless === now || !held) return;
      seen.current = { photos: was.photos, roofless: now };
      input.act(input.sort(was.photos));
    },
  });
  useEffect(() => {
    if (open) moves.resort(roofless);
  }, [open, roofless, moves]);
  return moves;
}
