'use client';
import type { FormatPack, StudioDocument, WalkAsk, WalkOffers, WalkSite } from '@heliogrid/domain';
import { useContext, useEffect, useMemo, useState } from 'react';
import { SiteReaderContext } from './site-readers';

/**
 * The paths offered, and whether they answer the walkways as they stand now (`fresh`); `failed` with
 * its *Try again* when the newest ask could not be worked out — the first, or one after a list was in,
 * whose list then stands not fresh — and `null` while asking or answered.
 */
export interface WalkOffersRead {
  readonly offers: WalkOffers | null;
  readonly fresh: boolean;
  readonly failed: (() => void) | null;
  /** *Try again* was pressed and its answer is not in yet. */
  readonly retrying: boolean;
}

/**
 * The paths offered, worked out in the worker while they are asked for (`site` given): their lanes and
 * reach take long on a big site, and the page never waits for them. While they are asked, the last
 * answer stands until the newer one comes, so an open sheet keeps its list — marked not `fresh`, so
 * nothing is added from a list of a moment before (walkways just added would be offered again).
 */
export function useWalkOffers(
  site: WalkSite | null,
  facts: FormatPack['steel'],
  steel: StudioDocument['steel'],
): WalkOffersRead {
  const readers = useContext(SiteReaderContext);
  const use = steel?.use;
  const walks = steel?.walks;
  const ask = useMemo((): WalkAsk | null => {
    if (site === null || walks === undefined) return null;
    const { walkway, cleaningReachM: reachM, rules, clearM } = facts;
    return { site, walkway, reachM, headRoomM: rules.headRoomM, clearM: clearM.person, use, walks };
  }, [site, facts, use, walks]);
  const [got, setGot] = useState<{ readonly for: WalkAsk; readonly offers: WalkOffers } | null>(
    null,
  );
  const [failed, setFailed] = useState<WalkAsk | null>(null);
  const [tries, setTries] = useState(0);
  const [retrying, setRetrying] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new try asks the same walkways again
  useEffect(() => {
    // Nothing asked: an answer kept from before never stands for the next ask.
    if (ask === null) {
      setGot(null);
      return;
    }
    let current = true;
    void readers.walks(ask).then((answer) => {
      if (!current || answer === null) return;
      setRetrying(false);
      if ('failed' in answer) setFailed(ask);
      else {
        setGot({ for: ask, offers: answer });
        setFailed(null);
      }
    });
    return () => {
      current = false;
    };
  }, [ask, readers, tries]);
  return useMemo((): WalkOffersRead => {
    if (ask === null) return NOT_ASKED;
    const retry =
      failed === ask
        ? () => {
            setFailed(null);
            setRetrying(true);
            setTries((n) => n + 1);
          }
        : null;
    const fresh = got !== null && got.for === ask;
    return { offers: got?.offers ?? null, fresh, failed: retry, retrying };
  }, [ask, got, failed, retrying]);
}

const NOT_ASKED: WalkOffersRead = { offers: null, fresh: false, failed: null, retrying: false };
