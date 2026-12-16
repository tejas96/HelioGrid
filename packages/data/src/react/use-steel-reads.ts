'use client';
import type { SteelAnswer, SteelAsk } from '@heliogrid/domain/studio-kernel';
import { useContext, useEffect, useState } from 'react';
import { SiteReaderContext } from './site-readers';

/** One steel to make, by the name its answer is read under. */
export interface SteelRead<Key extends string> {
  readonly key: Key;
  readonly ask: SteelAsk;
}

/** What came back for one steel: its answer, or that the maker failed on it. */
export type SteelGot = SteelAnswer | 'failed';

/** The answers in, and whether they are of the steels asked now or still of the ones before. */
export interface SteelReads<Key extends string> {
  readonly answers: ReadonlyMap<Key, SteelGot>;
  readonly fresh: boolean;
}

/**
 * The steels asked, made in the worker one after the other (`T-M05-005`): the first first — the
 * picked frame, or the design's own steel — so its numbers stand while the others still come. The
 * lane passes by an ask that waits behind a newer one of its kind, so each goes once the one before
 * it is in; a newer list drops what is still coming of the older. `null` asks nothing.
 */
export function useSteelReads<Key extends string>(
  reads: readonly SteelRead<Key>[] | null,
  /** A new number asks the same steels again (*Try again*). */
  tries: number,
): SteelReads<Key> {
  const readers = useContext(SiteReaderContext);
  const [got, setGot] = useState<{
    readonly of: readonly SteelRead<Key>[] | null;
    readonly answers: ReadonlyMap<Key, SteelGot>;
  }>({ of: null, answers: new Map() });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a try asks the same steels again
  useEffect(() => {
    if (reads === null || reads.length === 0) return;
    let current = true;
    const answers = new Map<Key, SteelGot>();
    void (async () => {
      for (const read of reads) {
        const answer = await readers.steel(read.ask);
        if (!current) return;
        // Passed by a newer ask of its scope: the asker that sent it reads that one.
        if (answer === null) continue;
        answers.set(read.key, 'failed' in answer ? 'failed' : answer);
        setGot({ of: reads, answers: new Map(answers) });
      }
    })();
    return () => {
      current = false;
    };
  }, [reads, readers, tries]);
  // The answers of an older list stand, marked so, while the newer one's are made: a number on the
  // screen stays quiet in its place instead of going blank.
  return { answers: got.answers, fresh: got.of === reads };
}
