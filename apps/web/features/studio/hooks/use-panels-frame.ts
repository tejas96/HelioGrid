'use client';
import { type RefObject, useEffect, useRef, useState } from 'react';
import type { ChromeRoom } from './use-chrome-room';

/** A press that moves this far, in CSS pixels, is the person's own move of the map. */
const MOVED_PX = 6;

/** The part at the foot, with the room the roofs were framed for. */
interface Framed {
  readonly open: boolean;
  /** The roofs were framed again for this part. */
  readonly asked: boolean;
  readonly bottom: number;
  readonly start: number;
  readonly card: string | null;
}

/** Whether what stands open now asks for another frame. */
function framesAgain(was: Framed, now: Omit<Framed, 'asked'>, moved: boolean): boolean {
  const taller = now.open && now.bottom > was.bottom;
  if (taller && !was.open) return true;
  // A part the roofs were framed for gives its room back as it closes; one line about the roof took none.
  const closes = !now.open && was.open && was.asked;
  const back = now.card !== null && now.card !== was.card && now.bottom !== was.bottom;
  return !moved && (closes || back || taller || now.start !== was.start);
}

/**
 * The Panels step frames the roofs as large as its room lets it (`T-M05-004`): as the step is taken in
 * hand, as a part at its foot needs more room than the roofs were framed for, as that part closes, and as a
 * list opens beside its tool, until the person moves the map themselves; their view then stays. A part that
 * stands lower than the pill, or turns a page to a shorter one, moves nothing; one that comes back from
 * under a taller one, as the card does from under the panel picker, is framed for again.
 */
export function usePanelsFrame(
  here: boolean,
  open: boolean,
  /** Which card with pages of its own stands there (`useCardRoom`); `null` for any other part. */
  card: string | null,
  /** A row is in hand: the camera keeps that one in view itself (`useRowFrame`). */
  onRow: boolean,
  { bottom, start }: Pick<ChromeRoom, 'bottom' | 'start'>,
  frame: RefObject<HTMLElement | null>,
): object | null {
  const moved = useRef(false);
  /** The step has not framed anything yet since it was taken in hand. */
  const fresh = useRef(true);
  const [ask, setAsk] = useState<object | null>(null);
  const was = useRef<Framed>({ open: false, asked: false, bottom: 0, start: 0, card });
  // Before the press below is forgotten: it says whether the person moved the map under the last part.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a row let go frames the roofs by its own ask
  useEffect(() => {
    const now = { open, bottom, start, card };
    const asks = here && !onRow && (fresh.current || framesAgain(was.current, now, moved.current));
    if (!here) setAsk(null);
    else if (asks) setAsk({});
    fresh.current = !here;
    const framed = asks || !open;
    was.current = {
      open: here && open,
      asked: open && (asks || (was.current.open && was.current.asked)),
      bottom: framed ? bottom : was.current.bottom,
      start,
      card: framed ? card : was.current.card,
    };
  }, [here, open, bottom, start, card]);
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
