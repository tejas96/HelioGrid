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

/** A picture the line-up may read from: the sky picture as the api sends it, or as the ground holds it. */
interface LineUpSource {
  readonly kind: string;
  readonly source?: string;
  readonly pieces?: readonly SkyPicturePiece[];
  readonly around?: readonly SkyPicturePiece[];
}

/**
 * The sky picture the line-up reads: the surround where there is one, else the sharp centre. The
 * line-up's grid reaches at least 50 m each way; the ~91 m sharp centre would put its credit strip
 * and its edge inside it and weaken the match, while the ~366 m surround keeps both outside. Its
 * 0.29 m pixels are finer than the grid's 0.5 m cells, so it finds the same shift as the centre.
 */
export function lineUpPiecesOf(picture: LineUpSource): readonly SkyPicturePiece[] | null {
  if (picture.source !== 'google' || picture.pieces === undefined) return null;
  const around = picture.around ?? [];
  return around.length > 0 ? around : picture.pieces;
}

/**
 * The Google sky picture, read for the whole opening whichever picture shows (`T-M05-002`): the
 * line-up is worked from its pieces, Compare lays it under the photo, and the first roof drawn on
 * the straight-down picture moved by a line-up keeps it as the picture it was drawn on.
 */
export function usePlainSky(query: UseQueryResult<SkyPictureWire>): {
  readonly read: Read<SkyPictureWire>;
  /** The pieces the line-up reads from it; `null` while it is read, none where there is none. */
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
      pieces: google !== null ? lineUpPiecesOf(google) : waiting ? null : NO_PIECES,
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
