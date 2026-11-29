import { describe, expect, it } from 'vitest';
import type { StudioPicture } from '../../src/react/studio-document-state';
import { lineUpPiecesOf } from '../../src/react/use-automatic-line-up';

/**
 * The automatic line-up compares the sky picture with Google's straight-down one over a grid at
 * least 50 m each way. The sharp centre is only ~91 m across, so its credit strip and its edge fall
 * inside that grid: the line-up reads the wider surround where there is one — the picture it was
 * measured on — and the sharp centre only when it stands alone.
 */
const piece = (half: number) => ({
  image: 'data:image/jpeg;base64,AA==',
  west: -half,
  south: -half,
  east: half,
  north: half,
});
const sharp = piece(45);
const wide = piece(91);
const sky = (around: readonly ReturnType<typeof piece>[]): StudioPicture => ({
  kind: 'sky',
  source: 'google',
  credit: 'Imagery © Google',
  metresPerPixel: 0.07,
  takenOn: null,
  pieces: [sharp],
  around,
  laid: { creditStrip: 0, pieces: [sharp], around },
});

describe('the pieces the automatic line-up reads', () => {
  it('reads the surround where the sky picture has one', () => {
    expect(lineUpPiecesOf(sky([wide]))).toEqual([wide]);
  });

  it('reads the sharp centre where it stands alone', () => {
    expect(lineUpPiecesOf(sky([]))).toEqual([sharp]);
  });

  it('reads nothing from a picture that is not Google sky', () => {
    expect(lineUpPiecesOf({ kind: 'waiting' })).toBeNull();
  });
});
