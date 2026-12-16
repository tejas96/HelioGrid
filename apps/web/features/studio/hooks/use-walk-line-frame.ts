'use client';
import type { StudioScreen, WalksLine, WalksSeen } from '@heliogrid/data/react';
import { useState } from 'react';
import type { SteelSplitFrame } from './use-steel-split-frame';

interface Held extends SteelSplitFrame {
  readonly key: string;
}

/**
 * The walkways' rail line (`T-M05-005`, `K06`) shows the walkways it names: the camera goes to them as
 * the line comes into sight, as it names other walkways, and as it comes out again from behind what
 * stood over it by itself — the opening's notes, a question, the card — so a note in front of it at the
 * opening does not use the frame up. A part the person opened and closed again moves nothing. The frame
 * stays after the line goes (a rail added, ×), so an older frame never flies the view back; it goes with
 * the step.
 */
export function useWalkLineFrame(studio: StudioScreen): SteelSplitFrame | null {
  const { step, steel } = studio;
  const here = step === 'structure';
  const seen = walkLineSeen(studio);
  const [held, setHeld] = useState<Held | null>(null);
  const [behind, setBehind] = useState(false);
  const covered =
    here && steel.foot === null && steel.footOpen && namedOf(steel.walks.line) !== null;
  if (covered && !behind) setBehind(true);
  const key =
    seen === null
      ? null
      : `${seen.on}:${seen.box.west}:${seen.box.east}:${seen.box.south}:${seen.box.north}`;
  if (seen !== null && key !== null && (held?.key !== key || behind)) {
    const roof = studio.document?.roofs.findIndex((one) => one.id === seen.on) ?? -1;
    const upM = studio.scene.levels[roof]?.topM ?? 0;
    setBehind(false);
    setHeld({ key, ask: {}, box: seen.box, upM });
  } else if (!here && held !== null) {
    setHeld(null);
  }
  return held;
}

/** Where the walkways a rail line names lie; `null` for no line, or the legs' line, which names none. */
const namedOf = (line: WalksLine | null): WalksSeen | null =>
  line === null || line.kind === 'legs' ? null : line.seen;

/** Where the walkways the rail line names lie, while the line stands in sight; `null`: none. */
export function walkLineSeen({ step, steel }: StudioScreen): WalksSeen | null {
  const free = step === 'structure' && !steel.footOpen && steel.foot === null;
  return free ? namedOf(steel.walks.line) : null;
}
