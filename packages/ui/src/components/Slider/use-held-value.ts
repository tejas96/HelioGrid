import { useRef, useState } from 'react';

/**
 * The value a slider shows: while a finger, the mouse or a key holds it, where it is held; else
 * the value it was given. A caller that only saves on release (`onCommit`) gives no new value
 * while it is held, so the thumb would spring back under the finger and release the old value.
 *
 * `hold` says whether the value is another than the last one held: a finger that rests still moves by
 * a pixel, and a caller that answers one value with its neighbour would be asked again and swing.
 * `holding` says whether anything moved it since the last `let`: a key let go or a focus leaving
 * that moved nothing commits nothing.
 */
export function useHeldValue(value: number) {
  const [held, setHeld] = useState<number | null>(null);
  const last = useRef<number | null>(null);
  return {
    shown: held ?? value,
    hold: (next: number): boolean => {
      if (last.current === next) return false;
      last.current = next;
      setHeld(next);
      return true;
    },
    holding: (): boolean => last.current !== null,
    let: () => {
      last.current = null;
      setHeld(null);
    },
  };
}
