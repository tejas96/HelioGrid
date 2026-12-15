import type { WeatherFact } from '@heliogrid/contracts';
import {
  type AreaRef,
  type Coordinate,
  distanceKm,
  WEATHER_NO_SNOW_ABOVE_C,
  WEATHER_QUAKE_REACH_KM,
  WEATHER_STATION_REACH_KM,
} from '@heliogrid/domain';
import { type CodeFactTables, districtFactOf } from '@heliogrid/domain/server';
import {
  type DayRecord,
  type KeptQuake,
  type KeptRose,
  type KeptStation,
  toTenth,
} from './weather-source';

/*
 * The facts of a site's weather, put together from what is kept (`T-M05-005`): every distance from
 * the EXACT pin, though the outside answers were asked and kept for the rounded place.
 */

/** Quakes shown, strongest first. */
const QUAKES_SHOWN = 5;
/** Thirty years of days: a record long enough that its extremes are the place's. */
const LONG_AIR_DAYS = 10_950;
/** Two records of one day agree when the smaller is within this share of the larger. */
const AGREE_SHARE = 0.9;

/** A kept station, with the day its source was asked. */
export interface StationKept extends KeptStation {
  readonly at: string;
}

interface Near extends StationKept {
  readonly km: number;
}

type Said = Pick<WeatherFact, 'source' | 'at' | 'oneSource'>;
type Measured = NonNullable<DayRecord>;
type Kind = 'gust' | 'rainDay' | 'low' | 'high' | 'snow';

const agrees = (a: Measured, b: Measured) =>
  a.day === b.day && Math.min(a.value, b.value) >= AGREE_SHARE * Math.max(a.value, b.value);

/** The stations within reach of the exact pin, nearest first. */
export function stationsNear(pin: Coordinate, kept: readonly StationKept[]): Near[] {
  return kept
    .map((station) => ({ ...station, km: distanceKm(pin, station) }))
    .filter((station) => station.km <= WEATHER_STATION_REACH_KM)
    .sort((a, b) => a.km - b.km);
}

/** The station with the most of one record, and whether another source's station backs it. */
function mostOf(near: readonly Near[], kind: Kind) {
  let best: { station: Near; record: Measured } | null = null;
  for (const station of near) {
    const record = station[kind];
    if (record !== null && (best === null || record.value > best.record.value)) {
      best = { station, record };
    }
  }
  if (best === null) return null;
  const { station, record } = best;
  const backed = near.some((other) => {
    const theirs = other[kind];
    return other.source !== station.source && theirs !== null && agrees(record, theirs);
  });
  return { station, record, said: { source: station.source, at: station.at, oneSource: !backed } };
}

export function gustFact(near: readonly Near[], today: string): WeatherFact {
  const most = mostOf(near, 'gust');
  if (most === null) return { key: 'gust', value: null, source: '', at: today, oneSource: true };
  const { station, record, said } = most;
  return {
    key: 'gust',
    value: {
      ms: toTenth(record.value),
      day: record.day,
      station: station.name,
      km: toTenth(station.km),
    },
    ...said,
  };
}

/** The weather office's own records for the district's station, where it lies within reach. */
function officeRecords(
  pin: Coordinate | null,
  tables: CodeFactTables | null,
  area: AreaRef | null,
) {
  if (pin === null || tables === null || area === null) return null;
  const records = districtFactOf(tables.stationRecords, area);
  if (records === null) return null;
  const km = distanceKm(pin, records);
  return km > WEATHER_STATION_REACH_KM ? null : { records, km, source: tables.recordsSource };
}

export interface SiteKept {
  readonly pin: Coordinate | null;
  readonly area: AreaRef | null;
  readonly tables: CodeFactTables | null;
  readonly near: readonly Near[];
  readonly today: string;
}

export function rainDayFact({ pin, area, tables, near, today }: SiteKept): WeatherFact {
  const office = officeRecords(pin, tables, area);
  if (office !== null) {
    const { records, km, source } = office;
    const record = { value: records.rainDay.mm, day: records.rainDay.day };
    const backed = near.some(
      (station) => station.rainDay !== null && agrees(record, station.rainDay),
    );
    return {
      key: 'rain_day',
      value: { mm: record.value, day: record.day, station: records.station, km: toTenth(km) },
      source,
      at: today,
      oneSource: !backed,
    };
  }
  const most = mostOf(near, 'rainDay');
  if (most === null)
    return { key: 'rain_day', value: null, source: '', at: today, oneSource: true };
  const { station, record, said } = most;
  return {
    key: 'rain_day',
    value: {
      mm: toTenth(record.value),
      day: record.day,
      station: station.name,
      km: toTenth(station.km),
    },
    ...said,
  };
}

/** The lowest and highest air: the weather office's list, else the nearest long-kept station. */
export function heatFact({ pin, area, tables, near, today }: SiteKept): WeatherFact {
  const withAir = near.filter((station) => station.low !== null && station.high !== null);
  const office = officeRecords(pin, tables, area);
  if (office !== null) {
    const { records, km, source } = office;
    return {
      key: 'heat',
      value: {
        lowC: records.low.c,
        highC: records.high.c,
        station: records.station,
        km: toTenth(km),
      },
      source,
      at: today,
      oneSource: withAir.length === 0,
    };
  }
  // The nearest station with a long record; else the one that has kept the air longest.
  const long = withAir.filter((each) => each.airDays >= LONG_AIR_DAYS);
  const [station] = long.length > 0 ? long : [...withAir].sort((a, b) => b.airDays - a.airDays);
  if (station?.low == null || station.high === null) {
    return { key: 'heat', value: null, source: '', at: today, oneSource: true };
  }
  return {
    key: 'heat',
    value: {
      lowC: toTenth(station.low.value),
      highC: toTenth(station.high.value),
      station: station.name,
      km: toTenth(station.km),
    },
    source: station.source,
    at: station.at,
    oneSource: withAir.length === 1,
  };
}

/** The deepest snow measured; "no snow" only where the air is known never to fall under 2 °C. */
export function snowFact(near: readonly Near[], heat: WeatherFact, today: string): WeatherFact {
  const most = mostOf(
    near.filter((station) => (station.snow?.value ?? 0) > 0),
    'snow',
  );
  if (most !== null) {
    const { record, said } = most;
    return { key: 'snow', value: { cm: Math.round(record.value), day: record.day }, ...said };
  }
  if (heat.key === 'heat' && heat.value !== null && heat.value.lowC > WEATHER_NO_SNOW_ABOVE_C) {
    return {
      key: 'snow',
      value: { none: true },
      source: heat.source,
      at: heat.at,
      oneSource: heat.oneSource,
    };
  }
  return { key: 'snow', value: null, source: '', at: today, oneSource: true };
}

/** Where the wind comes from, by one model: its speed is a range of one. */
export function windRoseFact(
  rose: { value: KeptRose | null; at: string } | null,
  today: string,
): WeatherFact {
  const said: Said = { source: 'NASA POWER', at: rose?.at ?? today, oneSource: true };
  if (rose?.value == null) return { key: 'wind_rose', value: null, ...said };
  const sides = rose.value.sides.map(({ deg, share, meanMs }) => ({
    deg,
    share,
    lowMs: meanMs,
    highMs: meanMs,
  }));
  return { key: 'wind_rose', value: { sides, agree: null }, ...said };
}

export function quakesFact(
  pin: Coordinate | null,
  quakes: { value: readonly KeptQuake[]; at: string } | null,
  today: string,
): WeatherFact {
  const said: Said = { source: 'USGS', at: quakes?.at ?? today, oneSource: true };
  if (pin === null || quakes === null) return { key: 'quakes', value: null, ...said };
  const value = quakes.value
    .map((quake) => ({ mag: quake.mag, day: quake.day, km: toTenth(distanceKm(pin, quake)) }))
    .filter((quake) => quake.km <= WEATHER_QUAKE_REACH_KM)
    .sort((a, b) => b.mag - a.mag)
    .slice(0, QUAKES_SHOWN);
  return { key: 'quakes', value, ...said };
}

/**
 * The code's facts of the district, from the market's pack alone: `needsDistrict` where the site has
 * none set, `null` where the pack holds no row for it, or holds no code facts at all.
 */
export function codeFacts(
  tables: CodeFactTables | null,
  area: AreaRef | null,
  today: string,
): WeatherFact[] {
  const said: Said = { source: tables === null ? '' : 'BMTPC', at: today, oneSource: true };
  const hour: WeatherFact = {
    key: 'rain_hour',
    value: null,
    source: '',
    at: today,
    oneSource: true,
  };
  if (tables === null) {
    return [
      { key: 'code_wind', value: null, ...said },
      { key: 'quake_zone', value: null, ...said },
      hour,
    ];
  }
  if (area?.district == null) {
    const needsDistrict = { needsDistrict: true } as const;
    return [
      { key: 'code_wind', value: needsDistrict, ...said },
      { key: 'quake_zone', value: needsDistrict, ...said },
      hour,
    ];
  }
  const bands = districtFactOf(tables.windBands, area);
  const zones = districtFactOf(tables.quakeZones, area);
  return [
    {
      key: 'code_wind',
      value:
        bands === null
          ? null
          : {
              bands: bands.map((band) => ({ ms: [...band.ms], share: band.share })),
              code: tables.windCode,
              years: tables.windYears,
            },
      ...said,
    },
    {
      key: 'quake_zone',
      value:
        zones === null
          ? null
          : { zones: zones.map((zone) => ({ ...zone })), code: tables.quakeCode },
      ...said,
    },
    hour,
  ];
}
