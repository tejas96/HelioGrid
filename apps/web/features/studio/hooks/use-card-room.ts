'use client';
import { useMemo, useState } from 'react';
import type { ChromeRoom } from './use-chrome-room';

/**
 * The low parts the foot of the Panels step changes between — its pill, a row's bar, one line about the
 * roof — as one card: the map counts on the tallest of them and stays where it is as they come and go.
 */
export const REST = 'rest';

/**
 * The room the camera counts on while a card stands at the foot (`T-M05-004`): the tallest of the card's
 * pages so far. Its lines, its ways to make more room and its offer — or the sun on each panel and on the
 * whole roof — are read one after the other over a roof that stays where it is. `card`: which card, `null`
 * for any other part. A canvas of another size measures afresh.
 */
export function useCardRoom(room: ChromeRoom, card: string | null): ChromeRoom {
  const size = `${room.wide}x${room.high}`;
  const [held, setHeld] = useState<Held>({ card, size, bottom: 0, rest: 0, before: null });
  const sized = held.size === size;
  const same = sized && held.card === card;
  // A card that takes another part's place is measured a moment after: that part's room is not its own.
  const before = held.card === card ? held.before : room;
  const own = card === null || room === before ? 0 : room.bottom;
  const kept = sized ? held.rest : 0;
  const tallest = Math.max(same ? held.bottom : card === REST ? kept : 0, own);
  const rest = card === REST ? tallest : kept;
  if (!same || held.bottom !== tallest) setHeld({ card, size, bottom: tallest, rest, before });
  // Not measured yet, the foot at rest is as tall as it was before another part stood there.
  const bottom =
    card === REST && own === 0 && tallest > 0 ? tallest : Math.max(tallest, room.bottom);
  return useMemo(() => (bottom === room.bottom ? room : { ...room, bottom }), [room, bottom]);
}

interface Held {
  readonly card: string | null;
  readonly size: string;
  readonly bottom: number;
  /** The tallest of the foot's low parts, kept while another part stands in their place. */
  readonly rest: number;
  /** The room as it was when this card came; `null` for the first. */
  readonly before: ChromeRoom | null;
}
