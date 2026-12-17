'use client';
import type { DesignFrameShown } from '@heliogrid/data/react';
import { CARD_FRAMES, type SteelReady } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';

/** A section's name never breaks across lines: its sizes are read as one. */
const NBSP = '\u00a0';

/**
 * A frame's name: the company's, else the kind it is named by — a frame on legs by its real legs, as a
 * hand may have changed them (`frameNamedBy`), with its rafters where those legs are another kind than
 * its own (`frameRaftersNamed`), as the bar names it.
 */
export function frameNameOf(
  frame: {
    readonly name: string | null;
    readonly named: SteelReady;
    readonly rafters: string | null;
  },
  words: StudioCanvasWords,
): string {
  if (frame.name !== null) return frame.name;
  const kind = CARD_FRAMES.find((one) => one === frame.named);
  if (kind === undefined) return frame.named;
  const legs = words.steel.frame(kind);
  return frame.rafters === null ? legs : words.steel.mixedName(legs, frame.rafters);
}

/** How many rows a frame of the design is on, and its legs' section. */
export const frameRowsOf = (frame: DesignFrameShown, words: StudioCanvasWords) =>
  words.steel.follow.frames.rowsLegs(frame.rows, frame.legs?.replaceAll(' ', NBSP) ?? null);
