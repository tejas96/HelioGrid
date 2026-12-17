'use client';
import type { FormatPack, StudioDocument, WalkAsk, WalkOffers, WalkSite } from '@heliogrid/domain';
import { useContext, useEffect, useMemo, useState } from 'react';
import { SiteReaderContext } from './site-readers';

/**
 * The paths offered, worked out in the worker while they are asked for (`site` given): their lanes and
 * reach take long on a big site, and the page never waits for them. While they are asked, the last
 * answer stands until the newer one comes, so an open sheet keeps its list.
 */
export function useWalkOffers(
  site: WalkSite | null,
  facts: FormatPack['steel'],
  steel: StudioDocument['steel'],
): WalkOffers | null {
  const readers = useContext(SiteReaderContext);
  const use = steel?.use;
  const walks = steel?.walks;
  const ask = useMemo((): WalkAsk | null => {
    if (site === null || walks === undefined) return null;
    const { walkway, cleaningReachM: reachM, rules, clearM } = facts;
    return { site, walkway, reachM, headRoomM: rules.headRoomM, clearM: clearM.person, use, walks };
  }, [site, facts, use, walks]);
  const [got, setGot] = useState<WalkOffers | null>(null);
  useEffect(() => {
    // Nothing asked: an answer kept from before never stands for the next ask.
    if (ask === null) {
      setGot(null);
      return;
    }
    let current = true;
    void readers.walks(ask).then((offers) => {
      if (current) setGot(offers);
    });
    return () => {
      current = false;
    };
  }, [ask, readers]);
  return ask === null ? null : got;
}
