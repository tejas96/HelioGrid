'use client';
import type { StudioDocument } from '@heliogrid/domain';
import type { SteelAnswer } from '@heliogrid/domain/studio-kernel';
import { useEffect, useRef, useState } from 'react';
import type { SteelFlash } from './steel-screen-view';

/**
 * The rows whose steel changed by itself (`T-M05-005`, steel follows the panels): a row nobody changed
 * by hand whose legs or spacing the maker gave anew after its panels changed in another step — an end
 * pulled, a panel put in, a row added after the yes. Their numbers flash once as the Structure step is
 * taken in hand again; a change a person makes in the step itself never flashes, since every answer
 * the step sees while in hand is the one the next comparison starts from.
 */

/** Each panel row's made numbers, in one word: its legs and its spans to the centimetre. */
function steelSumsOf(answer: SteelAnswer): ReadonlyMap<string, string> {
  const sums = new Map<string, string>();
  for (const table of answer.made.rows) {
    const sum = `${table.legs}|${table.spans.map((span) => Math.round(span * 100)).join(',')}`;
    for (const row of table.rows) sums.set(row, sum);
  }
  return sums;
}

/**
 * The tables of `answer` that changed by themselves since `before` was seen: an untouched row whose
 * numbers differ, or a row with steel that was not there. Nothing before: nothing to compare.
 */
function steelFlashedOf(
  before: ReadonlyMap<string, string> | null,
  answer: SteelAnswer,
  document: StudioDocument,
): ReadonlySet<number> {
  if (before === null || before.size === 0) return NONE;
  const sums = steelSumsOf(answer);
  const hand = new Set(
    (document.steel?.rows ?? []).filter((row) => row.hand !== undefined).map((row) => row.row),
  );
  const tables = new Set<number>();
  for (const table of answer.made.rows) {
    if (table.rows.some((row) => hand.has(row))) continue;
    if (table.rows.some((row) => before.get(row) !== sums.get(row))) tables.add(table.index);
  }
  return tables.size === 0 ? NONE : tables;
}

const NONE: ReadonlySet<number> = new Set();

/**
 * The flash of the design's own steel: worked out from the first fresh answer after the step is taken
 * in hand, against the last answer it saw before it was left. `null` with nothing to flash.
 */
export function useSteelFlash(
  here: boolean,
  answer: SteelAnswer | null,
  fresh: boolean,
  document: StudioDocument | null,
): SteelFlash | null {
  const seen = useRef<ReadonlyMap<string, string> | null>(null);
  const entering = useRef(false);
  const [flash, setFlash] = useState<SteelFlash | null>(null);
  useEffect(() => {
    if (!here) {
      entering.current = true;
      setFlash(null);
    }
  }, [here]);
  useEffect(() => {
    if (!here || !fresh || answer === null || document === null) return;
    if (entering.current) {
      entering.current = false;
      const tables = steelFlashedOf(seen.current, answer, document);
      setFlash((was) => (tables.size === 0 ? null : { tables, id: (was?.id ?? 0) + 1 }));
    }
    seen.current = steelSumsOf(answer);
  }, [here, fresh, answer, document]);
  return flash;
}
