'use client';
import type { StudioScreen } from '@heliogrid/data/react';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import type { FrameKept } from '../components/camera-reveal';
import { useCardKept } from './use-card-kept';
import { useMapMoved } from './use-map-moved';
import { steelFeetLook } from './use-steel-feet-frame';

/**
 * The Structure step's card taking the foot back from one of its questions, the floor, a maker's sheet or
 * the taps they open (`R11`): the house is framed again over the card, so the card never covers what a
 * tap went close to. A person who moved the view themselves since the card opened keeps their view.
 * `null` until the card comes back.
 */
export function useSteelCardBack(
  studio: StudioScreen,
  frame: RefObject<HTMLElement | null>,
): object | null {
  const here = studio.step === 'structure';
  const held = here ? (studio.steel.held?.kind ?? null) : null;
  const [ask, setAsk] = useState<object | null>(null);
  const was = useRef(held);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the foot changing hands is what asks
  useEffect(() => {
    if (was.current === 'roofs' && held === 'card' && !moved.current) setAsk({});
    else if (held !== 'card' && held !== 'roofs') setAsk(null);
    was.current = held;
  }, [held]);
  // After the ask above, which reads the move: the card and its sheets are one stretch of moves.
  const moved = useMapMoved(frame, here, held === 'card' || held === 'roofs');
  return ask;
}

/**
 * The card that changes the steel that stands (`M18`) frames the house over itself as it opens, and the
 * note of legs with no free place (`E02`) goes close on what they stand on; left by ×, Esc, *No steel*
 * or the yes, each gives the camera back where it stood, so the person's zoom stays, as a sheet keeps
 * it. A person who moved the view while one stood keeps their own view; a frame the step asks as it
 * goes flies on from there.
 */
export function useSteelChangeKept(
  studio: StudioScreen,
  frame: RefObject<HTMLElement | null>,
): FrameKept {
  const here = studio.step === 'structure';
  const open =
    here && ((studio.steel.card?.change ?? null) !== null || steelFeetLook(studio) !== null);
  const card = useMemo(() => (open ? {} : null), [open]);
  const moved = useMapMoved(frame, here, open);
  // Read as the card goes, before the move is forgotten: another step takes the camera on to its own view.
  return useCardKept(card, !here || moved.current);
}
