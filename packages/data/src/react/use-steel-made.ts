'use client';
import type {
  FormatPack,
  RoofFacts,
  SteelTiedWhy,
  StudioDocument,
  StudioSteel,
} from '@heliogrid/domain';
import type { SteelAsk } from '@heliogrid/domain/studio-kernel';
import { useMemo } from 'react';
import { type SteelFigures, steelFiguresOf } from './steel-shown';
import { type SteelGot, type SteelRead, useSteelReads } from './use-steel-reads';

/**
 * A steel the step asks for: the design's own (`steel`), the card's picks together, or one frame of one
 * line of the card (`steel-card-of.ts` names them).
 */
export type SteelKey = string;

export interface StepSteels {
  /** The steels the card would write, by key; `null` while the card is not shown. */
  readonly offers: ReadonlyMap<SteelKey, StudioSteel> | null;
  readonly answers: ReadonlyMap<SteelKey, SteelGot>;
  /** The answers are of the steels asked now; else still of the ones before. */
  readonly fresh: boolean;
  /** Something is asked. */
  readonly asking: boolean;
  /** Each offer's figures on the card, and the design's own steel's. */
  readonly tiles: ReadonlyMap<SteelKey, SteelFigures | null>;
  readonly own: SteelFigures | null;
}

/** The design has steel chosen: a steel with no row yet only keeps what was said before the yes. */
export const steelChosen = (document: StudioDocument | null): boolean =>
  (document?.steel?.rows.length ?? 0) > 0;

/** What the maker in the worker is asked for a steel of the design: one shape for every asker. */
export const steelAskOf = (
  document: StudioDocument,
  steel: StudioSteel,
  facts: RoofFacts,
  latitude: number,
  formats: FormatPack,
): SteelAsk => ({ document, facts, latitude, steel, walkUnderFreeM: null, pack: formats.steel });

/**
 * The steels of the Structure step, made in the worker (`T-M05-005`): with the card shown, each steel
 * it offers in the order given — the picks together first — one ask for a steel two keys share; with
 * steel chosen, the design's own after them. One list, so no ask of the step passes another by.
 */
export function useSteelMade(input: {
  readonly document: StudioDocument | null;
  readonly facts: RoofFacts;
  readonly formats: FormatPack;
  readonly latitude: number;
  readonly here: boolean;
  /** The card's steels, the first first; `null` while the card is not shown. */
  readonly offers: ReadonlyMap<SteelKey, StudioSteel> | null;
  readonly tied: SteelTiedWhy | null;
  readonly tries: number;
}): StepSteels {
  const { document, here, offers, facts, latitude, tied, formats } = input;
  const steel = steelChosen(document) ? (document?.steel ?? null) : null;
  const reads = useMemo((): SteelRead<SteelKey>[] | null => {
    if (!here || document === null) return null;
    const askOf = (of: StudioSteel) => steelAskOf(document, of, facts, latitude, formats);
    // A steel two keys share is asked once, under its first key.
    const asked = new Set<StudioSteel>();
    const asks: SteelRead<SteelKey>[] = [];
    for (const [key, offered] of offers ?? []) {
      if (asked.has(offered)) continue;
      asked.add(offered);
      asks.push({ key, ask: askOf(offered) });
    }
    if (steel !== null) asks.push({ key: 'steel', ask: askOf(steel) });
    return asks.length === 0 ? null : asks;
  }, [here, document, offers, steel, facts, latitude, formats]);
  const { answers: made, fresh } = useSteelReads(reads, input.tries);
  const answers = useMemo(() => {
    // Every key of a shared steel reads its one answer.
    const all = new Map(made);
    const firstKey = new Map<StudioSteel, SteelKey>();
    for (const [key, offered] of offers ?? []) {
      const first = firstKey.get(offered);
      if (first === undefined) firstKey.set(offered, key);
      else if (made.has(first)) all.set(key, made.get(first) as SteelGot);
    }
    return all;
  }, [made, offers]);
  const figures = useMemo(() => {
    const tiles = new Map<SteelKey, SteelFigures | null>();
    let own: SteelFigures | null = null;
    if (document === null) return { tiles, own };
    for (const [key, got] of answers) {
      if (key === 'steel') {
        own = steel === null ? null : steelFiguresOf(got, document, steel, tied);
        continue;
      }
      const offered = offers?.get(key);
      tiles.set(key, offered === undefined ? null : steelFiguresOf(got, document, offered, tied));
    }
    return { tiles, own };
  }, [answers, document, steel, offers, tied]);
  return { offers, answers, fresh, asking: reads !== null, ...figures };
}
