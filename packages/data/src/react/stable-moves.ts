'use client';
import { useInsertionEffect, useRef, useState } from 'react';

/**
 * A screen's moves, made once: each forwards to the moves of the newest render React committed, so
 * a part that keeps a move — in an effect, a listener, a memoised child — never holds an old one,
 * and a part given the moves never renders again because they were made anew.
 *
 * The newest moves are kept in an insertion effect: after a render is committed, never while it
 * renders (a render repeated or thrown away leaves the moves shown), and before any layout effect,
 * so a child's layout effect that runs a move already reaches the newest ones. A move is called
 * from an event, an effect or a listener, never while rendering.
 */
export function useStableMoves<Moves extends object>(moves: Moves): Moves {
  const newest = useRef(moves);
  useInsertionEffect(() => {
    newest.current = moves;
  });
  const [stable] = useState(() => {
    const forwarding: Record<string, unknown> = {};
    for (const name of Object.keys(moves)) {
      forwarding[name] = (...args: unknown[]) =>
        (newest.current as Record<string, (...given: unknown[]) => unknown>)[name]?.(...args);
    }
    return forwarding as Moves;
  });
  return stable;
}
