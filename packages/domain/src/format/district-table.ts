import type { AreaRef } from './areas';

/**
 * A market's facts by district, in the shape `proposals/built-in-yield.ts` keeps its yields: region
 * code → district name → the fact, as the market's area list names them. So two districts of one name
 * in two regions never meet, and a district picked from the list needs no map to be found.
 */
export interface DistrictTable<T> {
  readonly districts: Readonly<Record<string, Readonly<Record<string, T>>>>;
}

/**
 * One wind band of a district (IS 875 Part 3): the speeds the source groups in it, m/s, the 3-second
 * gust 10 m up in open land once in 50 years, and the share of the district it covers, %. BMTPC's table
 * joins 50 and 55, and 39 and 44, in one column, so a band holds one speed or two.
 */
export interface WindBand {
  readonly ms: readonly number[];
  readonly share: number;
}

/** One earthquake zone of a district (IS 1893 Part 1, 2016: II to V) and the share it covers, %. */
export interface QuakeZoneShare {
  readonly zone: string;
  readonly share: number;
}

/**
 * What the weather office's all-time list says for the district's own station: the wettest day, and
 * the lowest and highest air. The station's point is where NOAA's station list puts it.
 */
export interface StationRecords {
  readonly station: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly rainDay: { readonly mm: number; readonly day: string };
  readonly low: { readonly c: number; readonly day: string };
  readonly high: { readonly c: number; readonly day: string };
}

/** A district's row, read as `builtInMonthlyYield` reads one; `null` where the table holds none. */
export function districtFactOf<T>(table: DistrictTable<T>, ref: AreaRef): T | null {
  if (ref.district === null) return null;
  return table.districts[ref.area]?.[ref.district] ?? null;
}
