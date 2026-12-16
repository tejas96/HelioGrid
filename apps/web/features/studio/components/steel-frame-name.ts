'use client';
import type { DesignFrameShown } from '@heliogrid/data/react';
import { CARD_FRAMES, type SteelReady } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';

/** A section's name never breaks across lines: its sizes are read as one. */
const NBSP = '\u00a0';

/**
 * A frame's name: the company's, else the kind it is named by — a frame on legs by its real legs, as a
 * hand may have changed them (`frameNamedBy`).
 */
export function frameNameOf(
  frame: { readonly name: string | null; readonly named: SteelReady },
  words: StudioCanvasWords,
): string {
  if (frame.name !== null) return frame.name;
  const kind = CARD_FRAMES.find((one) => one === frame.named);
  return kind === undefined ? frame.named : words.steel.frame(kind);
}

/** How many rows a frame of the design is on, and its legs' section. */
export const frameRowsOf = (frame: DesignFrameShown, words: StudioCanvasWords) =>
  words.steel.follow.frames.rowsLegs(frame.rows, frame.legs?.replaceAll(' ', NBSP) ?? null);
