'use client';
import { useMemo, useState } from 'react';
import type { ChromeRoom } from './use-chrome-room';

/**
 * The room the camera counts on while a card stands at the foot (`T-M05-004`): the tallest of the card's
 * pages so far. Its lines, its ways to make more room and its offer are read one after the other over a
 * roof that stays where it is.
 */
export function useCardRoom(room: ChromeRoom, onCard: boolean): ChromeRoom {
  const [held, setHeld] = useState({ onCard, bottom: room.bottom });
  const bottom = onCard && held.onCard ? Math.max(held.bottom, room.bottom) : room.bottom;
  if (held.onCard !== onCard || held.bottom !== bottom) setHeld({ onCard, bottom });
  return useMemo(() => (bottom === room.bottom ? room : { ...room, bottom }), [room, bottom]);
}
