'use client';
import type { SiteWeatherWire } from '@heliogrid/contracts';
import { kmhOf, type Read } from '@heliogrid/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { queryKeys } from '../cache/keys';
import { useRepositories } from './context';
import { useRead } from './read';
import { useTenantId } from './use-tenant-id';

/**
 * The weather at the design's site (`T-M05-005`), asked as the Structure step is taken in hand: the
 * step never waits for it. While the server says it is still asking outside sources, the page asks
 * again after these many milliseconds, the last one again and again, and stops after `ASKING_FOR_MS`
 * with what it has: each fact still missing then reads as not known.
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
  const speeds = fact.value.bands.flatMap((band) => band.ms).map(kmhOf);
  const bands = [...new Set(speeds)].sort((a, b) => a - b);
  return bands.length === 0 ? null : bands;
}

/** The site's weather as the Structure step reads it. */
export interface SiteWeatherRead {
  readonly codeWindKmh: readonly number[] | null;
  /**
   * The answer. Its `asking` turns false once the page stops asking, so a fact still missing then is
   * not known rather than coming. Failed: the api could not be reached and no answer is kept; its
   * retry asks again from the start.
   */
  readonly read: Read<SiteWeatherWire>;
}

export function useSiteWeather(designId: string, wanted: boolean): SiteWeatherRead {
  const repositories = useRepositories();
  const tenantId = useTenantId();
  const [asks, setAsks] = useState(0);
  const query = useQuery({
    queryKey: [...queryKeys.studio.design(tenantId, designId), 'weather'],
    queryFn: ({ signal }) => repositories.studio.weather(designId, signal),
    enabled: tenantId !== '' && wanted,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const { refetch } = query;
  const read = useRead(query);
  const value = read.kind === 'ready' ? read.value : null;
  const stillAsking = value?.asking === true && waitedOf(asks) < ASKING_FOR_MS;
  const wait = stillAsking ? waitOf(asks) : undefined;
  useEffect(() => {
    if (wait === undefined) return;
    const timer = setTimeout(() => {
      setAsks((done) => done + 1);
      void refetch();
    }, wait);
    return () => clearTimeout(timer);
  }, [wait, refetch]);
  const weather = useMemo((): Read<SiteWeatherWire> => {
    if (read.kind === 'failed') {
      return {
        ...read,
        retry: () => {
          setAsks(0);
          read.retry();
        },
      };
    }
    if (value === null || value.asking === stillAsking) return read;
    return { kind: 'ready', value: { ...value, asking: false } };
  }, [read, value, stillAsking]);
  const codeWind = codeWindOf(value);
  const key = codeWind?.join(',') ?? '';
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the bands' whole data
  const codeWindKmh = useMemo(() => codeWind, [key]);
  return useMemo(() => ({ codeWindKmh, read: weather }), [codeWindKmh, weather]);
}
