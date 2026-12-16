'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { useState } from 'react';
import type { SteelSplitFrame } from './use-steel-split-frame';

interface Held extends SteelSplitFrame {
  readonly key: string;
}

/** Where the legs with no free place look, while their note stands; `null`: none. */
export function steelFeetLook({ step, steel }: StudioScreen) {
  return step === 'structure' ? (steel.roofs.feet?.stuck?.look ?? null) : null;
}

/**
 * The note of legs with no free place (`T-M05-005`, `E02`) shows what they stand on: the camera goes
 * close to the thing the first leg stands on, its name and the leg in view, once as the note comes and
 * again when it names another place. The frame stays after the note goes, so an older frame never flies
 * the view back; it goes with the step.
 */
export function useSteelFeetFrame(studio: StudioScreen): SteelSplitFrame | null {
  const here = studio.step === 'structure';
  const look = steelFeetLook(studio);
  const [held, setHeld] = useState<Held | null>(null);
  const key =
    look === null ? null : `${look.box.west}:${look.box.east}:${look.box.south}:${look.box.north}`;
  if (look !== null && key !== null && held?.key !== key) {
    setHeld({ key, ask: {}, box: look.box, upM: look.upM });
  } else if (!here && held !== null) {
    setHeld(null);
  }
  return held;
}
