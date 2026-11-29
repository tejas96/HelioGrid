'use client';
import type { SkyPicturePiece, SkyPictureWire } from '@heliogrid/contracts';
import {
  type PictureStamp,
  type Read,
  type SiteLineUp,
  type StudioDocument,
  stampDrawnOn,
} from '@heliogrid/domain';
import type { UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useRead } from './read';

const NO_PIECES: readonly SkyPicturePiece[] = [];

/**
 * The Google sky picture, read for the whole opening whichever picture shows (`T-M05-002`): the
 * line-up is worked from its pieces, Compare lays it under the photo, and the first roof drawn on
 * the straight-down picture moved by a line-up keeps it as the picture it was drawn on.
 */
export function usePlainSky(query: UseQueryResult<SkyPictureWire>): {
  readonly read: Read<SkyPictureWire>;
  /** Its pieces; `null` while it is read, none where there is no Google sky picture. */
  readonly pieces: readonly SkyPicturePiece[] | null;
  readonly stamp: PictureStamp | null;
} {
  const read = useRead(query);
  const value = read.kind === 'ready' ? read.value : null;
  const waiting = read.kind === 'loading';
  return useMemo(() => {
    const google = value?.kind === 'picture' && value.source === 'google' ? value : null;
    return {
      read,
      pieces: google !== null ? google.pieces : waiting ? null : NO_PIECES,
      stamp: google === null ? null : { source: google.source, takenOn: google.takenOn },
    };
  }, [read, value, waiting]);
}

/** The picture the first roof keeps: the sky picture while a line-up moves the straight-down one. */
export function drawnStampOf(
  shown: PictureStamp | null,
  sky: PictureStamp | null,
  document: StudioDocument | null,
  automatic: SiteLineUp | null,
): PictureStamp | null {
  const linedUp = automatic !== null || document?.site?.lineUp !== undefined;
  return stampDrawnOn(shown, sky, linedUp);
}
