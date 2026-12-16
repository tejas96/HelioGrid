'use client';
import {
  type History,
  type SteelLost,
  type StudioDocument,
  steelFramedNew,
  steelLostAnswered,
  steelLostOf,
} from '@heliogrid/domain';
import { useCallback, useMemo, useRef, useState } from 'react';

/**
 * Every step's change on its way to the screen and the save (`T-M05-005`, §6): a panel row it added
 * takes the design's steel at once, and a change that would take steel a person changed by hand is
 * held for one question, asked in the step where it was made (`E05`, `E33`). Held, it is shown and not
 * saved; *Keep my legs* or *Make it new* saves it with the answer, one Undo step for both; × puts the
 * design back as it was. Every step's change passes here, so the Roof and Objects steps ask too.
 */

/** A change held for its question. */
export interface SteelHeld {
  readonly lost: SteelLost;
  /** The history before the change: × puts it back. */
  readonly before: History<StudioDocument>;
  /** The change as made, with what rides on it: what an answer saves. */
  readonly shown: History<StudioDocument>;
}

/** What becomes of a change: on its way, held for its question, or refused while one waits. */
export type SteelGuarded =
  | { readonly kind: 'go'; readonly history: History<StudioDocument> }
  | { readonly kind: 'held'; readonly held: SteelHeld }
  | { readonly kind: 'wait' };

/** The question as a step's foot shows it, and its answers. */
export interface SteelLostAsk {
  readonly lost: SteelLost;
  /** *Keep my legs*, or *Make it new* with `fresh`: saved with the change, one Undo step. */
  readonly answer: (fresh: boolean) => void;
  /** ×: the design as it was before the change; nothing was saved. */
  readonly back: () => void;
}

export interface SteelGuard {
  readonly check: (
    before: History<StudioDocument> | null,
    next: History<StudioDocument>,
  ) => SteelGuarded;
  readonly hold: (held: SteelHeld) => void;
}

/** What becomes of `next`, made on `before`, while `held` waits for its answer or not. */
export function steelGuarded(
  held: SteelHeld | null,
  before: History<StudioDocument> | null,
  next: History<StudioDocument>,
): SteelGuarded {
  if (held !== null) return { kind: 'wait' };
  // An Undo or a Redo hands back a design as it was saved: nothing is asked again.
  if (before === null || next.present === before.past.at(-1) || next.present === before.future[0])
    return { kind: 'go', history: next };
  const framed = steelFramedNew(before.present, next.present);
  const shown = framed === next.present ? next : { ...next, present: framed };
  const lost = steelLostOf(before.present, shown.present);
  return lost === null
    ? { kind: 'go', history: shown }
    : { kind: 'held', held: { lost, before, shown } };
}

/**
 * The guard every change passes, and the question it holds. A question stands while the change it
 * asks of is what the screen shows: an Undo, or "Open theirs", puts it away.
 */
export function useSteelHeld(
  latest: { readonly current: History<StudioDocument> | null },
  setHistory: (next: History<StudioDocument>) => void,
  queue: { readonly put: (document: StudioDocument) => void },
): { readonly guard: SteelGuard; readonly ask: SteelLostAsk | null } {
  const [held, setHeld] = useState<SteelHeld | null>(null);
  // What a change reads at the moment it runs, never a render behind.
  const now = useRef<SteelHeld | null>(null);
  const put = useCallback((next: SteelHeld | null) => {
    now.current = next;
    setHeld(next);
  }, []);
  /** The question waiting now; one whose change the screen no longer shows is put away. */
  const waiting = useCallback(() => {
    const asked = now.current;
    if (asked !== null && latest.current !== asked.shown) put(null);
    return now.current;
  }, [latest, put]);
  const guard = useMemo(
    (): SteelGuard => ({
      check: (before, next) => steelGuarded(waiting(), before, next),
      hold: put,
    }),
    [waiting, put],
  );
  const answer = useCallback(
    (fresh: boolean) => {
      const asked = waiting();
      if (asked === null) return;
      put(null);
      const present = steelLostAnswered(asked.shown.present, asked.lost, fresh);
      const next = present === asked.shown.present ? asked.shown : { ...asked.shown, present };
      setHistory(next);
      queue.put(next.present);
    },
    [waiting, put, setHistory, queue],
  );
  const back = useCallback(() => {
    const asked = waiting();
    put(null);
    if (asked !== null) setHistory(asked.before);
  }, [waiting, put, setHistory]);
  const shown = held !== null && latest.current === held.shown ? held : null;
  const ask = useMemo(
    () => (shown === null ? null : { lost: shown.lost, answer, back }),
    [shown, answer, back],
  );
  return { guard, ask };
}
