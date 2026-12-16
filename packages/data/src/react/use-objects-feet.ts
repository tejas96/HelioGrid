'use client';
import {
  type FormatPack,
  type ObjectKind,
  objectKindOf,
  objectsOf,
  type RoofFacts,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ObjectsFeetView } from './objects-feet-view';
import { useStableMoves } from './stable-moves';
import { steelAskOf, steelChosen } from './use-steel-made';
import { type SteelGot, type SteelRead, useSteelReads } from './use-steel-reads';

/**
 * The legs a thing put in the Objects step now stands under (`T-M05-005`, §6): with steel chosen, the
 * steel is made in the worker for the design as the step found it and as it is now — never on the main
 * thread — and the legs that stand on a thing with no free place beside it (a leg a person moved stays
 * where they put it) are counted. More than before, the step's foot says so with *Look*, and Structure
 * gets its amber dot, until Structure is opened or × is pressed.
 */

interface FeetHeld {
  readonly legs: number;
  readonly hand: boolean;
  readonly what: ObjectKind;
}

/** The legs standing on a thing in a made steel, those a hand wrote down apart; `null` while not in. */
function onThings(
  got: SteelGot | undefined,
): { readonly all: number; readonly hand: number } | null {
  if (got === undefined || got === 'failed') return null;
  let all = 0;
  let hand = 0;
  for (const table of got.made.rows) {
    for (const note of table.notes) {
      if (note.kind !== 'stuck' || note.why !== 'thing') continue;
      all += 1;
      if ((table.ids[note.line] ?? null) !== null) hand += 1;
    }
  }
  return { all, hand };
}

/** The thing a change added or moved last: one of the design's things that is new or not as it was. */
function changedThing(
  before: readonly SiteObject[],
  after: readonly SiteObject[],
): SiteObject | null {
  const was = new Map(before.map((thing) => [thing.id, thing]));
  return after.filter((thing) => was.get(thing.id) !== thing).at(-1) ?? null;
}

type Key = 'was' | 'now';

export function useObjectsFeet(input: {
  /** The Objects step is in hand. */
  readonly here: boolean;
  /** Structure is in hand: the note is seen there. */
  readonly structure: boolean;
  readonly document: StudioDocument | null;
  readonly facts: RoofFacts;
  readonly formats: FormatPack;
  readonly latitude: number;
  readonly look: () => void;
}): { readonly view: ObjectsFeetView | null; readonly count: number } {
  const { here, structure, document, facts, formats, latitude } = input;
  // The design as the step found it, or as it stood when the note was last seen.
  const [base, setBase] = useState<StudioDocument | null>(null);
  const [held, setHeld] = useState<FeetHeld | null>(null);
  const wasHere = useRef(false);
  useEffect(() => {
    if (here && (!wasHere.current || base === null)) setBase(document);
    wasHere.current = here;
  }, [here, document, base]);
  useEffect(() => {
    if (structure) setHeld(null);
  }, [structure]);
  const thing =
    base === null || document === null ? null : changedThing(objectsOf(base), objectsOf(document));
  const reads = useMemo((): SteelRead<Key>[] | null => {
    if (!here || thing === null || document === null || base === null) return null;
    if (!steelChosen(document) || document.steel === undefined) return null;
    const now = {
      key: 'now' as const,
      ask: steelAskOf(document, document.steel, facts, latitude, formats),
    };
    if (!steelChosen(base) || base.steel === undefined) return [now];
    return [{ key: 'was', ask: steelAskOf(base, base.steel, facts, latitude, formats) }, now];
  }, [here, thing, document, base, facts, latitude, formats]);
  const { answers, fresh } = useSteelReads(reads, 0);
  const now = onThings(answers.get('now'));
  const was = reads?.length === 2 ? onThings(answers.get('was')) : { all: 0, hand: 0 };
  const what = thing === null ? null : objectKindOf(thing.kind);
  const legs = now === null || was === null ? null : Math.max(0, now.all - was.all);
  const hand = now === null || was === null ? 0 : Math.max(0, now.hand - was.hand);
  // While the step is in hand the note follows the newest answer; left, it stands until it is seen.
  useEffect(() => {
    if (!here || !fresh || legs === null || what === null) return;
    setHeld(legs === 0 ? null : { legs, hand: hand >= legs, what });
  }, [here, fresh, legs, hand, what]);
  const moves = useStableMoves({
    look: input.look,
    seen: () => {
      setHeld(null);
      setBase(document);
    },
  });
  const view = useMemo(() => (held === null ? null : { ...held, ...moves }), [held, moves]);
  return { view, count: held?.legs ?? 0 };
}
