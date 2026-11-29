'use client';
import { type RefObject, useEffect, useInsertionEffect, useRef } from 'react';

/**
 * A press outside a part that is open (a platform adapter): it runs `onAway`. A press inside the
 * part is not away, nor one inside `keep` — the control that opened the part, which closes it
 * itself.
 */
export function usePressAway(
  part: RefObject<HTMLElement | null>,
  open: boolean,
  onAway: () => void,
  /** A selector of what else is not away. */
  keep?: string,
): void {
  const away = () => onAway();
  const awayNow = useRef(away);
  useInsertionEffect(() => {
    awayNow.current = away;
  });
  useEffect(() => {
    if (!open) return;
    const pressed = (event: PointerEvent) => {
      const at = event.target;
      if (!(at instanceof Element) || part.current?.contains(at)) return;
      if (keep !== undefined && at.closest(keep) !== null) return;
      awayNow.current();
    };
    document.addEventListener('pointerdown', pressed, true);
    return () => document.removeEventListener('pointerdown', pressed, true);
  }, [open, part, keep]);
}
