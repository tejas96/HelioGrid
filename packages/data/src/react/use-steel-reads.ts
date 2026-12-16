'use client';
import { type StudioSteel, steelSame } from '@heliogrid/domain';
import type { SteelAnswer, SteelAsk } from '@heliogrid/domain/studio-kernel';
import { useContext, useEffect, useMemo, useState } from 'react';
import { SiteReaderContext } from './site-readers';

/** One steel to make, by the name its answer is read under. */
export interface SteelRead<Key extends string> {
  readonly key: Key;
  readonly ask: SteelAsk;
}

/** What came back for one steel: its answer, or that the maker failed on it. */
export type SteelGot = SteelAnswer | 'failed';

/**
 * What an earlier ask gave a name of the list asked now that has no answer of its own yet: for the same
 * ask it is that name's own answer (`ask`); for the same steel on a design changed since, it stands in
 * until the new one comes (`steel`); for another steel under the same name (`name`), only what keeps a
 * picture in place may read it. A failure never stands in: it is asked again.
 */
export interface SteelStandIn {
  readonly got: SteelAnswer;
  readonly same: 'ask' | 'steel' | 'name';
}

/** The answers in, and whether they are of the steels asked now or still of the ones before. */
export interface SteelReads<Key extends string> {
  readonly answers: ReadonlyMap<Key, SteelGot>;
  readonly fresh: boolean;
  /** For each name of the list asked now with no answer of its own yet, what an earlier ask gave. */
  readonly older: ReadonlyMap<Key, SteelStandIn>;
  /**
   * The newest answer an earlier list gave under each name, for any name — one not asked now too, as a
   * name that shares another's ask is not: only what a name showed before may stand on it again.
   */
  readonly named: ReadonlyMap<Key, SteelAnswer>;
}

/** An answer kept past its own list, with the ask it answers. */
interface Kept<Key extends string> {
  readonly key: Key;
  readonly ask: SteelAsk;
  readonly got: SteelAnswer;
}

interface Got<Key extends string> {
  readonly of: readonly SteelRead<Key>[] | null;
  readonly answers: ReadonlyMap<Key, SteelGot>;
  /** The answers of the lists before `of`, newest first. */
  readonly kept: readonly Kept<Key>[];
}

/** Two steels compared once: the card asks the same pairs again on every answer that comes. */
const compared = new WeakMap<StudioSteel, WeakMap<StudioSteel, boolean>>();
function sameSteel(a: StudioSteel, b: StudioSteel): boolean {
  if (a === b) return true;
  const known = compared.get(a)?.get(b);
  if (known !== undefined) return known;
  const same = steelSame(a, b);
  const row = compared.get(a) ?? new WeakMap<StudioSteel, boolean>();
  row.set(b, same);
  compared.set(a, row);
  return same;
}

/** The same ask: the maker, which reads nothing else, answers it the same. */
const sameAsk = (a: SteelAsk, b: SteelAsk): boolean =>
  a.document === b.document &&
  a.facts === b.facts &&
  a.latitude === b.latitude &&
  a.pack === b.pack &&
  a.walkUnderFreeM === b.walkUnderFreeM &&
  a.rows === b.rows &&
  a.carryM === b.carryM &&
  sameSteel(a.steel, b.steel);

/** The answers of a list, each with its ask; failures left out. */
function keptOf<Key extends string>(got: Got<Key>): Kept<Key>[] {
  return (got.of ?? []).flatMap((read) => {
    const answer = got.answers.get(read.key);
    return answer === undefined || answer === 'failed'
      ? []
      : [{ key: read.key, ask: read.ask, got: answer }];
  });
}

/**
 * What a newer list keeps of the answers before it, newest first: the newest under each name it asks
 * again, and the newest of each steel it asks again — so a list asked many times keeps no more than two
 * a name.
 */
function keptFor<Key extends string>(was: Got<Key>, reads: readonly SteelRead<Key>[]) {
  const kept: Kept<Key>[] = [];
  for (const one of [...keptOf(was), ...was.kept]) {
    const named = reads.some((read) => read.key === one.key);
    const newer = kept.some((each) => each.key === one.key);
    const steel = reads.some((read) => sameSteel(read.ask.steel, one.ask.steel));
    const again = kept.some((each) => sameSteel(each.ask.steel, one.ask.steel));
    if ((named && !newer) || (steel && !again)) kept.push(one);
  }
  return kept;
}

/**
 * The answers of the lists before the one asked now, newest first: while it has no answer in, the
 * answers still shown are of the one before.
 */
const poolOf = <Key extends string>(reads: readonly SteelRead<Key>[], got: Got<Key>) =>
  got.of === reads ? got.kept : [...keptOf(got), ...got.kept];

/** For each name not answered yet, the best an earlier ask gave: the same ask, the same steel, the name. */
function olderOf<Key extends string>(
  reads: readonly SteelRead<Key>[] | null,
  got: Got<Key>,
): ReadonlyMap<Key, SteelStandIn> {
  const older = new Map<Key, SteelStandIn>();
  if (reads === null) return older;
  const fresh = got.of === reads;
  const pool = poolOf(reads, got);
  for (const read of reads) {
    if (fresh && got.answers.has(read.key)) continue;
    const ask = pool.find((one) => sameAsk(one.ask, read.ask));
    const steel = ask ?? pool.find((one) => sameSteel(one.ask.steel, read.ask.steel));
    const name = steel ?? pool.find((one) => one.key === read.key);
    const same = ask !== undefined ? 'ask' : steel !== undefined ? 'steel' : 'name';
    if (name !== undefined) older.set(read.key, { got: name.got, same });
  }
  return older;
}

/** The newest answer the lists before gave under each name. */
function namedOf<Key extends string>(
  reads: readonly SteelRead<Key>[] | null,
  got: Got<Key>,
): ReadonlyMap<Key, SteelAnswer> {
  const named = new Map<Key, SteelAnswer>();
  if (reads === null) return named;
  for (const one of poolOf(reads, got)) if (!named.has(one.key)) named.set(one.key, one.got);
  return named;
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
  const [got, setGot] = useState<Got<Key>>({ of: null, answers: new Map(), kept: [] });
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
        const now = new Map(answers);
        setGot((was) => ({
          of: reads,
          answers: now,
          kept: was.of === reads ? was.kept : keptFor(was, reads),
        }));
      }
    })();
    return () => {
      current = false;
    };
  }, [reads, readers, tries]);
  const older = useMemo(() => olderOf(reads, got), [reads, got]);
  const named = useMemo(() => namedOf(reads, got), [reads, got]);
  // The answers of an older list stand, marked so, while the newer one's are made; `older` says, for
  // each name asked now, what earlier asks gave it and whether that was the same steel.
  return { answers: got.answers, fresh: got.of === reads, older, named };
}
