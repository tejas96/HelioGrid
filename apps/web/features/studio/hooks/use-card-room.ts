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
  const of = card === null ? null : `${card} ${room.wide}x${room.high}`;
  const [held, setHeld] = useState({ of, bottom: room.bottom });
  const bottom = of !== null && held.of === of ? Math.max(held.bottom, room.bottom) : room.bottom;
  if (held.of !== of || held.bottom !== bottom) setHeld({ of, bottom });
  return useMemo(() => (bottom === room.bottom ? room : { ...room, bottom }), [room, bottom]);
}
