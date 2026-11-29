'use client';
import { useEffect, useInsertionEffect, useRef } from 'react';

/**
 * Command K (Ctrl K off a Mac) opens the search from anywhere in the shell — the folded rail and the
 * pages without the sidebar's field too, so the key never depends on the field being drawn.
 */
export function useSearchKeys(open: () => void): void {
  const bring = (event: KeyboardEvent) => {
    if (event.key?.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    open();
  };
  const bringNow = useRef(bring);
  useInsertionEffect(() => {
    bringNow.current = bring;
  });
  useEffect(() => {
    const heard = (event: KeyboardEvent) => bringNow.current(event);
    document.addEventListener('keydown', heard);
    return () => document.removeEventListener('keydown', heard);
  }, []);
}
