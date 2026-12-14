'use client';
import { type RefObject, useEffect, useRef } from 'react';

/** A press that moves this far, in CSS pixels, is the person's own move of the map. */
const MOVED_PX = 6;

/**
 * Whether the person has panned, pinched or zoomed the map themselves since `since` last changed: a frame
 * asked for as a part at the foot grows would take their view away.
 */
export function useMapMoved(
  frame: RefObject<HTMLElement | null>,
  here: boolean,
  since: unknown,
): RefObject<boolean> {
  const moved = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new `since` forgets the person's last move
  useEffect(() => {
    const map = frame.current?.querySelector<HTMLElement>('.hg-studio-scene');
    if (!here || map == null) return;
    moved.current = false;
    let from: { x: number; y: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent) => {
      if (from === null || event.buttons === 0) return;
      if (Math.hypot(event.clientX - from.x, event.clientY - from.y) > MOVED_PX) {
        moved.current = true;
      }
    };
    const wheel = () => {
      moved.current = true;
    };
    map.addEventListener('pointerdown', down, true);
    map.addEventListener('pointermove', move, true);
    map.addEventListener('wheel', wheel, { passive: true });
    return () => {
      map.removeEventListener('pointerdown', down, true);
      map.removeEventListener('pointermove', move, true);
      map.removeEventListener('wheel', wheel);
    };
  }, [here, since, frame]);
  return moved;
}
