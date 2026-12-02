import { useEffect, useRef } from 'react';

/**
 * A part that closes while it held the keyboard focus — by its ×, Esc or the phone's back — leaves
 * the focus on nothing. Once it is gone the focus goes to where the person goes next: `opener`, the
 * control that opened the part. A focus that moved elsewhere by itself stays there.
 */
export function useFocusBack(open: boolean, opener: () => HTMLElement | null): void {
  const was = useRef(open);
  useEffect(() => {
    const closed = was.current && !open;
    was.current = open;
    if (!closed) return;
    // A frame on, the tools that stepped aside for the part are back and can take the focus.
    const frame = requestAnimationFrame(() => {
      const at = document.activeElement;
      if (at === null || at === document.body) opener()?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, opener]);
}
