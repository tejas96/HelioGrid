'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { DesignFrameShown } from '@heliogrid/data/react';
import { CARD_FRAMES, type CardFrame, type RoofMaterial, type SteelReady } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';

/** A section's name never breaks across lines: its sizes are read as one. */
const NBSP = '\u00a0';

/**
 * A ready frame's name, one way in every place — the bar, a line of the card, the engineer's list, *Your
 * own frames*: a frame on legs by its real legs, as a hand may have changed them (`frameNamedBy`), with
 * its rafters where those legs are another kind than its own (`frameRaftersNamed`); a rail frame by what
 * the roof it stands on gives (`frameMaterialOf`).
 */
export function frameKindNamed(
  frame: {
    readonly named: CardFrame;
    readonly rafters: string | null;
    readonly material: RoofMaterial;
  },
  words: StudioCanvasWords['steel'],
): TranslatedText {
  const legs = words.frame(frame.named, frame.material);
  return frame.rafters === null ? legs : words.mixedName(legs, frame.rafters);
}

/** A frame of the design's name: the company's, else its kind's (`frameKindNamed`). */
export function frameNameOf(
  frame: {
    readonly name: string | null;
    readonly named: SteelReady;
    readonly rafters: string | null;
    readonly material: RoofMaterial;
  },
  words: StudioCanvasWords,
): string {
  if (frame.name !== null) return frame.name;
  const kind = CARD_FRAMES.find((one) => one === frame.named);
  return kind === undefined ? frame.named : frameKindNamed({ ...frame, named: kind }, words.steel);
}

/** How many rows a frame of the design is on, and its legs' section. */
export const frameRowsOf = (frame: DesignFrameShown, words: StudioCanvasWords) =>
  words.steel.follow.frames.rowsLegs(frame.rows, frame.legs?.replaceAll(' ', NBSP) ?? null);
