'use client';
import { type RefObject, useEffect, useRef, useState } from 'react';
import type { ChromeRoom } from './use-chrome-room';

/** A press that moves this far, in CSS pixels, is the person's own move of the map. */
const MOVED_PX = 6;

/**
 * The Panels step frames the roofs as large as its room lets it (`T-M05-004`): as the step is taken in
 * hand, as a part opens at its foot or closes, as one needs more room than the roofs were framed for, and
 * as a list opens beside its tool, until the person moves the map themselves; their view then stays. A
 * part that turns a page to a shorter one moves nothing.
 */
export function usePanelsFrame(
  here: boolean,
  open: boolean,
  /** The camera stands close to the row in hand: its numbers opening and closing leave it there. */
  onRow: boolean,
  { bottom, start }: Pick<ChromeRoom, 'bottom' | 'start'>,
  frame: RefObject<HTMLElement | null>,
): object | null {
  const moved = useRef(false);
  /** The step has not framed anything yet since it was taken in hand. */
  const fresh = useRef(true);
  const [ask, setAsk] = useState<object | null>(null);
  const was = useRef({ open: false, bottom: 0, start: 0 });
  // Before the press below is forgotten: it says whether the person moved the map under the last part.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a row let go frames the roofs by its own ask
  useEffect(() => {
    const [opens, closes] = [open && !was.current.open, !open && was.current.open];
    // A part that closes gives its room back to the roofs; a pill that changes its height does not.
    const room = closes || (open && bottom > was.current.bottom) || start !== was.current.start;
    const asks = here && !onRow && (fresh.current || opens || (room && !moved.current));
    if (!here) setAsk(null);
    else if (asks) setAsk({});
    fresh.current = !here;
    const framed = asks || !open ? bottom : was.current.bottom;
    was.current = { open: here && open, bottom: framed, start };
  }, [here, open, bottom, start]);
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
  return ask;
}
