'use client';
import {
  type History,
  type SteelLost,
  type StudioDocument,
  steelFramedNew,
  steelLostAnswered,
  steelLostOf,
  steelWalksCoveredOf,
  type WalksCovered,
  walkCutAtGlass,
  walkMovedOffGlass,
} from '@heliogrid/domain';
import { useCallback, useMemo, useRef, useState } from 'react';
import { pathChanged } from './steel-walks-changes';
import { walkNumberOf } from './steel-walks-shown';

/**
 * Every step's change on its way to the screen and the save (`T-M05-005`): a panel row it added takes
 * the design's steel at once, and a change that would take steel a person changed by hand, or lay a
 * panel over a walkway, is held for one question, asked in the step where it was made. Held, it is
 * shown and not saved — nor is any system write made over it; the answer saves it, one Undo step for
 * both; × puts the design back as it was. Every step's change passes here, so the Roof and Objects
 * steps ask too. Steel a hand changed is asked of first; a walkway the answer still leaves under glass
 * asks next.
 */

/** What a held change asks: steel a hand changed would go, or glass now lies over a walkway. */
export type SteelHeldQuestion =
  | { readonly kind: 'lost'; readonly lost: SteelLost }
  | { readonly kind: 'walk'; readonly covered: WalksCovered };

/** A change held for its question. */
export interface SteelHeld {
  readonly ask: SteelHeldQuestion;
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

/** The question of steel a hand changed, as a step's foot shows it, and its answers. */
export interface SteelLostAsk {
  readonly lost: SteelLost;
  /** *Keep my legs*, or *Make it new* with `fresh`: saved with the change, one Undo step. */
  readonly answer: (fresh: boolean) => void;
  /** ×: the design as it was before the change; nothing was saved. */
  readonly back: () => void;
}

/** A panel laid over a walkway (§6 rule 1, §7.6), as a step's foot shows it, and its answers. */
export interface SteelWalkAsk {
  /** The walkways under the new glass, by the numbers people know them by. */
  readonly numbers: readonly number[];
  /** Those with no free place near: *Move the walkway* takes them out. */
  readonly stuck: number;
  /** *Move the walkway* (`true`) or *Keep the panel*: saved with the change, one Undo step. */
  readonly answer: (move: boolean) => void;
  /** ×: the design as it was before the change; nothing was saved. */
  readonly back: () => void;
}

/** What a step's foot asks while a change is held: by its kind. */
export type SteelHeldAsk =
  | ({ readonly kind: 'lost' } & SteelLostAsk)
  | ({ readonly kind: 'walk' } & SteelWalkAsk);

export interface SteelGuard {
  readonly check: (
    before: History<StudioDocument> | null,
    next: History<StudioDocument>,
  ) => SteelGuarded;
  readonly hold: (held: SteelHeld) => void;
  /**
   * A system write while a question waits (a scan's height, a note seen): it rides on the held change,
   * shown, and saved only with the answer; `true` where one waits, so the caller saves nothing.
   */
  readonly ride: (next: History<StudioDocument>) => boolean;
}

/** An Undo or a Redo: it hands back a design as it was saved. */
const undone = (before: History<StudioDocument>, next: History<StudioDocument>) =>
  next.present === before.past.at(-1) || next.present === before.future[0];

/** What becomes of `next`, made on `before`, while `held` waits for its answer or not. */
export function steelGuarded(
  held: SteelHeld | null,
  before: History<StudioDocument> | null,
  next: History<StudioDocument>,
): SteelGuarded {
  // An Undo or a Redo goes first, even while a question waits: it puts the question away, and nothing
  // is asked again.
  if (before === null || undone(before, next)) return { kind: 'go', history: next };
  if (held !== null) return { kind: 'wait' };
  const framed = steelFramedNew(before.present, next.present);
  const shown = framed === next.present ? next : { ...next, present: framed };
  const ask = questionOf(before.present, shown.present);
  return ask === null
    ? { kind: 'go', history: shown }
    : { kind: 'held', held: { ask, before, shown } };
}

/** What the change from `before` to `after` asks first: steel a hand changed, then a covered walkway. */
function questionOf(before: StudioDocument, after: StudioDocument): SteelHeldQuestion | null {
  const lost = steelLostOf(before, after);
  if (lost !== null) return { kind: 'lost', lost };
  const covered = steelWalksCoveredOf(before, after);
  return covered === null ? null : { kind: 'walk', covered };
}

/**
 * The design with the walkways under the new glass answered: each moved off it, or its stretch under
 * the glass taken out; a walkway's lifeline is laid again along what is left, in the same change.
 */
function walksAnswered(document: StudioDocument, covered: WalksCovered, move: boolean) {
  return covered.walks.reduce(
    (now, { id }) =>
      pathChanged(now, id, (at) => (move ? walkMovedOffGlass(at, id) : walkCutAtGlass(at, id))) ??
      now,
    document,
  );
}

/** A question answered: the design as the answer leaves the change. */
const answeredOf = (held: SteelHeld, yes: boolean): StudioDocument =>
  held.ask.kind === 'lost'
    ? steelLostAnswered(held.shown.present, held.ask.lost, yes)
    : walksAnswered(held.shown.present, held.ask.covered, yes);

/**
 * The guard every change passes, and the question it holds. A question stands while the change it
 * asks of is what the screen shows: an Undo, or "Open theirs", puts it away.
 */
export function useSteelHeld(
  latest: { readonly current: History<StudioDocument> | null },
  setHistory: (next: History<StudioDocument>) => void,
  queue: { readonly put: (document: StudioDocument) => void },
): { readonly guard: SteelGuard; readonly ask: SteelHeldAsk | null } {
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
      check: (before, next) => {
        const asked = waiting();
        const guarded = steelGuarded(asked, before, next);
        // Past a waiting question only an Undo or a Redo goes: the question goes with it.
        if (asked !== null && guarded.kind === 'go') put(null);
        return guarded;
      },
      hold: put,
      ride: (next) => {
        const asked = waiting();
        if (asked === null) return false;
        put({ ...asked, shown: next });
        return true;
      },
    }),
    [waiting, put],
  );
  const answer = useCallback(
    (yes: boolean) => {
      const asked = waiting();
      if (asked === null) return;
      put(null);
      const present = answeredOf(asked, yes);
      const next = present === asked.shown.present ? asked.shown : { ...asked.shown, present };
      setHistory(next);
      // Steel a hand changed answered, a walkway the change left under glass asks next.
      const covered =
        asked.ask.kind === 'lost' ? steelWalksCoveredOf(asked.before.present, present) : null;
      if (covered !== null)
        put({ ask: { kind: 'walk', covered }, before: asked.before, shown: next });
      else queue.put(next.present);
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
    () => (shown === null ? null : askOf(shown, answer, back)),
    [shown, answer, back],
  );
  return { guard, ask };
}

/** The question held, as the step's foot asks it. */
function askOf(held: SteelHeld, answer: (yes: boolean) => void, back: () => void): SteelHeldAsk {
  if (held.ask.kind === 'lost') return { kind: 'lost', lost: held.ask.lost, answer, back };
  const { walks } = held.ask.covered;
  return {
    kind: 'walk',
    numbers: walks.map((walk) => walkNumberOf(walk.id)),
    stuck: walks.filter((walk) => !walk.moves).length,
    answer,
    back,
  };
}
