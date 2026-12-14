'use client';
import { type MouseEvent, type PointerEvent, useMemo } from 'react';

/** A finger held on a button this long asks what it is, in milliseconds. */
const HELD_MS = 450;

/** What shows the word (`Tip.css`), as a mouse's rest on it does. */
const tipOf = (target: EventTarget): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('.hg-tip') : null;

/**
 * For a bar of icons, each in its `hg-tip`: a finger held on one shows its word, and lifting it then
 * does nothing.
 */
export function useHeldWord() {
  return useMemo(() => {
    let timer = 0;
    let said: HTMLElement | null = null;
    /** The press that asked for the word is no tap. */
    let asked = false;
    const quiet = () => {
      window.clearTimeout(timer);
      if (said !== null) delete said.dataset.said;
      said = null;
    };
    return {
      onPointerDownCapture: (event: PointerEvent<HTMLElement>) => {
        quiet();
        asked = false;
        const tip = event.pointerType === 'mouse' ? null : tipOf(event.target);
        if (tip === null) return;
        timer = window.setTimeout(() => {
          said = tip;
          asked = true;
          tip.dataset.said = 'true';
        }, HELD_MS);
      },
      onPointerUpCapture: quiet,
      onPointerCancelCapture: quiet,
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        if (!asked) return;
        asked = false;
        event.preventDefault();
        event.stopPropagation();
      },
    };
  }, []);
}
