'use client';
import type { SiteWeatherWire } from '@heliogrid/contracts';
import { type Coordinate, codeWindKmhOf, type Read } from '@heliogrid/domain';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { queryKeys } from '../cache/keys';
import { useRepositories } from './context';
import { useRead } from './read';
import { useTenantId } from './use-tenant-id';

/**
 * The weather at the design's site (`T-M05-005`), asked as the Structure step is taken in hand: the
 * step never waits for it. While the server says it is still asking outside sources, the page asks
 * again after these many milliseconds, the last one again and again, and stops after `ASKING_FOR_MS`
 * with what it has: each fact still missing then reads as not known. An ask again that fails meanwhile
 * keeps every fact already read, and is said as failed, with *Try again*, never as not known.
 */
const ASKED_AGAIN_MS = [5_000, 15_000, 30_000] as const;
const ASKING_FOR_MS = 180_000;

const waitOf = (asks: number): number =>
  ASKED_AGAIN_MS[Math.min(asks, ASKED_AGAIN_MS.length - 1)] as number;
const waitedOf = (asks: number): number =>
  Array.from({ length: asks }, (_, i) => waitOf(i)).reduce((sum, ms) => sum + ms, 0);

/** The code's wind of the place, each band in km/h; `null` where it is not known here (no district, no code). */
function codeWindOf(weather: SiteWeatherWire | null): readonly number[] | null {
  const fact = weather?.facts.find((each) => each.key === 'code_wind');
  if (fact?.key !== 'code_wind' || fact.value === null || !('bands' in fact.value)) return null;
  const bands = codeWindKmhOf(fact.value.bands);
  return bands.length === 0 ? null : bands;
}

/** The site's weather as the Structure step reads it. */
export interface SiteWeatherRead {
  readonly codeWindKmh: readonly number[] | null;
  /**
   * The answer. Its `asking` turns false once the page stops asking, so a fact still missing then is
   * not known rather than coming. Failed only while nothing was read: an ask again that fails keeps
   * what the asks before read.
   */
  readonly read: Read<SiteWeatherWire>;
  /**
   * The last ask failed — the first, or an ask again while the server was still asking: *Try again*,
   * which asks again from the start; `null` while none did.
   */
  readonly failed: (() => void) | null;
}

export function useSiteWeather(
  designId: string,
  wanted: boolean,
  /** The design's pin: the place's weather is its own, so a pin moved asks anew. */
  pin: Coordinate | null,
): SiteWeatherRead {
  const repositories = useRepositories();
  const tenantId = useTenantId();
  // The asks are counted for one place: a pin moved starts the count again.
  const place = `${pin?.latitude ?? ''}|${pin?.longitude ?? ''}`;
  const [asked, setAsked] = useState({ place, n: 0 });
  const asks = asked.place === place ? asked.n : 0;
  const setAsks = useCallback(
    (next: (n: number) => number) =>
      setAsked((now) => ({ place, n: next(now.place === place ? now.n : 0) })),
    [place],
  );
  const query = useQuery({
    queryKey: [
      ...queryKeys.studio.design(tenantId, designId),
      'weather',
      pin?.latitude ?? null,
      pin?.longitude ?? null,
    ],
    queryFn: ({ signal }) => repositories.studio.weather(designId, signal),
    enabled: tenantId !== '' && wanted,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const { refetch, isRefetchError } = query;
  const read = useRead(query);
  const value = read.kind === 'ready' ? read.value : null;
  const stillAsking = value?.asking === true && waitedOf(asks) < ASKING_FOR_MS;
  // The last ask again failed while the server was still asking: it says failed, with *Try again*,
  // never "not known", and what was read stays.
  const askFailed = value?.asking === true && isRefetchError;
  // Each ask arms the next, so the count keys the timer: past the third ask the wait stays the same.
  useEffect(() => {
    if (!stillAsking) return;
    const timer = setTimeout(() => {
      setAsks((done) => done + 1);
      void refetch();
    }, waitOf(asks));
    return () => clearTimeout(timer);
  }, [stillAsking, asks, refetch, setAsks]);
  const again = useCallback(() => {
    setAsks(() => 0);
    void refetch();
  }, [refetch, setAsks]);
  const weather = useMemo((): Read<SiteWeatherWire> => {
    if (read.kind === 'failed') return { ...read, retry: again };
    if (value === null || value.asking === stillAsking) return read;
    return { kind: 'ready', value: { ...value, asking: false } };
  }, [read, value, stillAsking, again]);
  const failed = read.kind === 'failed' || askFailed ? again : null;
  const codeWind = codeWindOf(value);
  const key = codeWind?.join(',') ?? '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the bands' whole data
  const codeWindKmh = useMemo(() => codeWind, [key]);
  return useMemo(() => ({ codeWindKmh, read: weather, failed }), [codeWindKmh, weather, failed]);
}
