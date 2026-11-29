'use client';
import type { StudioDocument } from '@heliogrid/domain';
import { useRef, useState } from 'react';
import type { PlanInHand } from './own-picture-screen-view';

/**
 * Your picture's Turn and the plan's Turn and See-through as their sliders hold them (the slider
 * law): drawn while held, kept as one change when let go — not again on the slider's blur, not when
 * the value is the stored one, and nothing when Undo, Back or putting the plan down `drop`ped it.
 */
export function useHeldSlides(
  commit: (keep: (present: StudioDocument) => StudioDocument | null) => void,
) {
  const [inHand, setInHand] = useState<PlanInHand | null>(null);
  const [heldTurn, setHeldTurn] = useState<number | null>(null);
  // Written by the moves alone: a release after a drop keeps nothing.
  const dropped = useRef(false);
  return {
    inHand,
    heldTurn,
    /** The plan dragged by a handle, held or let go; never a slider's hold. */
    setInHand,
    holdTurn: (deg: number) => {
      dropped.current = false;
      setHeldTurn(deg);
    },
    holdPlan: (held: PlanInHand) => {
      dropped.current = false;
      setInHand((was) => ({ ...was, ...held }));
    },
    /** What is held goes; `true` when something was. */
    drop: (): boolean => {
      const held = heldTurn !== null || inHand !== null;
      if (held) dropped.current = true;
      setHeldTurn(null);
      setInHand(null);
      return held;
    },
    /** Let go: the change kept once, or nothing after a drop. */
    release: (keep: (present: StudioDocument) => StudioDocument) => {
      setHeldTurn(null);
      setInHand(null);
      if (dropped.current) {
        dropped.current = false;
        return;
      }
      commit(keep);
    },
  };
}
