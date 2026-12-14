'use client';
import { useMemo, useState } from 'react';
import type { ChromeRoom } from './use-chrome-room';

/**
 * The room the camera counts on while a card stands at the foot (`T-M05-004`): the tallest of the card's
 * pages so far. Its lines, its ways to make more room and its offer — or the sun on each panel and on the
 * whole roof — are read one after the other over a roof that stays where it is. `card`: which card, `null`
 * for any other part. A canvas of another size measures afresh.
 */
export function useCardRoom(room: ChromeRoom, card: string | null): ChromeRoom {
  const size = `${room.wide}x${room.high}`;
  const [held, setHeld] = useState<Held>({ card, size, bottom: 0, before: null });
  const same = held.card === card && held.size === size;
  // A card that takes another part's place is measured a moment after: that part's room is not its own.
  const before = held.card === card ? held.before : room;
  const own = card === null || room === before ? 0 : room.bottom;
  const tallest = same ? Math.max(held.bottom, own) : own;
  if (!same || held.bottom !== tallest) setHeld({ card, size, bottom: tallest, before });
  const bottom = Math.max(tallest, room.bottom);
  return useMemo(() => (bottom === room.bottom ? room : { ...room, bottom }), [room, bottom]);
}

interface Held {
  readonly card: string | null;
  readonly size: string;
  readonly bottom: number;
  /** The room as it was when this card came; `null` for the first. */
  readonly before: ChromeRoom | null;
}
