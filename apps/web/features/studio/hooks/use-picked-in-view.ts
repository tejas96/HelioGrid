'use client';
import { type RefObject, useEffect } from 'react';

/**
 * The picked one of a row that slides sideways comes whole into view (`T-M05-004`): on a phone the third
 * picture stands cut, and a tap on it would leave its ring and its tick off the screen.
 */
export function usePickedInView(row: RefObject<HTMLElement | null>, picked: string | null): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: each new pick asks
  useEffect(() => {
    const at = row.current?.querySelector('[role="radio"][aria-checked="true"]');
    at?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [row, picked]);
}
