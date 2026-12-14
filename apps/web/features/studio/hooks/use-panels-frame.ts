'use client';
import { type RefObject, useEffect, useRef, useState } from 'react';

/** A press that moves this far, in CSS pixels, is the person's own move of the map. */
const MOVED_PX = 6;

/**
 * The Panels step frames the roofs as large as its room lets it (`T-M05-004`): as the step is taken in
 * hand, as a part opens at its foot and each time that part's height changes, until the person moves
 * the map themselves; their view then stays.
 */
export function usePanelsFrame(
  here: boolean,
  open: boolean,
  roomBottom: number,
  frame: RefObject<HTMLElement | null>,
): object | null {
  const moved = useRef(false);
  /** The step has not framed anything yet since it was taken in hand. */
  const fresh = useRef(true);
  const [ask, setAsk] = useState<object | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each part that opens forgets the person's last move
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
  }, [here, open, frame]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the part's height is what asks again
  useEffect(() => {
    if (!here) setAsk(null);
    // With its part closed the view stays as it is: only the step's own start frames it then.
    else if (open ? !moved.current : fresh.current) setAsk({});
    fresh.current = !here;
  }, [here, open, roomBottom]);
  return ask;
}
