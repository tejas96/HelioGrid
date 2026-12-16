'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { useState } from 'react';
import type { SteelSplitFrame } from './use-steel-split-frame';

interface Held extends SteelSplitFrame {
  readonly key: string;
  /** How it is built stands open; a closed one keeps its frame, so nothing older flies the view back. */
  readonly open: boolean;
}

/**
 * How it is built (`T-M05-005`, `P06`) goes close on the table whose parts a step lights, whole, the
 * card under it: as the view opens, and again only when a step lights another table, so stepping on one
 * table never moves the view. The frame stays after × (it goes with the step); opening the view again
 * frames the table again.
 */
export function useSteelBuildFrame(studio: StudioScreen): SteelSplitFrame | null {
  const here = studio.step === 'structure';
  const near = here ? (studio.steel.views.drawn?.build?.near ?? null) : null;
  const [held, setHeld] = useState<Held | null>(null);
  if (near !== null) {
    const { box, upM } = near;
    const key = `${box.west}:${box.east}:${box.south}:${box.north}:${upM}`;
    if (held === null || held.key !== key || !held.open)
      setHeld({ key, open: true, ask: {}, box, upM });
  } else if (!here && held !== null) {
    setHeld(null);
  } else if (held?.open === true) {
    setHeld({ ...held, open: false });
  }
  return held;
}
