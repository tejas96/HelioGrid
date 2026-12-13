'use client';
import { type RefObject, useEffect, useRef, useState } from 'react';

/** A press that moves this far, in CSS pixels, is the person's own move of the map. */
const MOVED_PX = 6;

/**
 * The Panels step's part at the foot frames the roofs in the room above it (`T-M05-004`): as it opens
 * and each time its height changes, until the person moves the map themselves; their view then stays.
 */
export function usePanelsFrame(
  open: boolean,
  roomBottom: number,
  frame: RefObject<HTMLElement | null>,
): object | null {
  const moved = useRef(false);
  const [ask, setAsk] = useState<object | null>(null);
  useEffect(() => {
    const map = frame.current?.querySelector<HTMLElement>('.hg-studio-scene');
    if (!open || map == null) return;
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
  }, [open, frame]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the part's height is what asks again
  useEffect(() => {
    if (!open) setAsk(null);
    else if (!moved.current) setAsk({});
  }, [open, roomBottom]);
  return ask;
}
