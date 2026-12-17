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
  type StationSource,
  toTenth,
  type WeatherSourceName,
} from './weather-source';

/*
 * The facts of a site's weather, put together from what is kept (`T-M05-005`): every distance from
 * the EXACT pin, though the outside answers were asked and kept for the rounded place. A fact not
 * known names the source that would hold it; a station fact whose sources answered and found no
 * station near, read or not, says so (`none`), which is a known answer, not an unknown one.
 */

/** Quakes shown, strongest first. */
const QUAKES_SHOWN = 5;
const DAYS_A_YEAR = 365;
/** A record this long has the place's own extremes. */
const LONG_AIR_YEARS = 30;
/**
 * The shortest record whose lowest and highest are shown as the place's, and so whose lowest can
 * say "no snow". A shorter one says nothing.
 */
const LEAST_AIR_YEARS = 10;
const LONG_AIR_DAYS = LONG_AIR_YEARS * DAYS_A_YEAR;
const LEAST_AIR_DAYS = LEAST_AIR_YEARS * DAYS_A_YEAR;
/** Two records of one day agree when the smaller is within this share of the larger. */
const AGREE_SHARE = 0.9;

const heldBy = (...sources: StationSource[]) => sources.join(', ');
/** Who would hold each station fact, named when it is not known or none is near. */
const HELD_BY = {
  gust: heldBy('NOAA GSOD', 'NOAA GHCN-Daily', 'Meteostat'),
  rainDay: heldBy('NOAA GHCN-Daily'),
  heat: heldBy('NOAA GSOD', 'NOAA GHCN-Daily'),
  snow: heldBy('NOAA GHCN-Daily', 'Meteostat'),
};

/** A kept station, with the day its source was asked. */
export interface StationKept extends KeptStation {
  readonly at: string;
}

interface Near extends StationKept {
  readonly km: number;
}

/** The day each source last answered for the place; one missing has not answered yet. */
export type Answered = ReadonlyMap<WeatherSourceName, string>;

type Said = Pick<WeatherFact, 'source' | 'at' | 'oneSource'>;
type Measured = NonNullable<DayRecord>;
type Kind = 'gust' | 'rainDay' | 'low' | 'high' | 'snow';

const agrees = (a: Measured, b: Measured) =>
  a.day === b.day && Math.min(a.value, b.value) >= AGREE_SHARE * Math.max(a.value, b.value);

/** Said of a fact not known: who would hold it, as of today. */
export const unknownBy = (source: string, today: string): Said => ({
  source,
  at: today,
  oneSource: false,
});

/** No station, read or only found, lies within reach, so none there has measured it. */
const NONE_NEAR = { none: true, withinKm: WEATHER_STATION_REACH_KM } as const;

/**
 * The day a station fact with no record says "none near": once all of `sources` answered, and no
 * station lies within reach of the exact pin, read or only found. Else `null`, not known: one not
 * read may hold the record, and one read may have measured it with no record kept (short, unbacked).
 */
function noneNearOn({ near, unread, answered }: SiteKept, sources: readonly WeatherSourceName[]) {
  const days = sources.map((source) => answered.get(source));
  if (near.length > 0 || unread.length > 0 || days.some((on) => on === undefined)) return null;
  return days.reduce<string>((latest, on) => (on !== undefined && on > latest ? on : latest), '');
}

/** The stations within reach of the exact pin, nearest first. */
export function stationsNear<S extends Coordinate>(pin: Coordinate, kept: readonly S[]) {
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

export interface SiteKept {
  readonly pin: Coordinate | null;
  readonly area: AreaRef | null;
  readonly tables: CodeFactTables | null;
  readonly near: readonly Near[];
  /** The stations found within reach of the exact pin and not read. */
  readonly unread: readonly Coordinate[];
  readonly answered: Answered;
  readonly today: string;
}

export function gustFact(site: SiteKept): WeatherFact {
  const most = mostOf(site.near, 'gust');
  if (most === null) {
    const asked = noneNearOn(site, ['noaa', 'meteostat']);
    return asked === null
      ? { key: 'gust', value: null, ...unknownBy(HELD_BY.gust, site.today) }
      : { key: 'gust', value: NONE_NEAR, source: HELD_BY.gust, at: asked, oneSource: false };
  }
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
  const records = districtFactOf(tables.records.districts, area);
  if (records === null) return null;
  const km = distanceKm(pin, records);
  return km > WEATHER_STATION_REACH_KM ? null : { records, km, table: tables.records };
}

export function rainDayFact(site: SiteKept): WeatherFact {
  const office = officeRecords(site.pin, site.tables, site.area);
  if (office !== null) {
    const { records, km, table } = office;
    const record = { value: records.rainDay.mm, day: records.rainDay.day };
    const backed = site.near.some(
      (station) => station.rainDay !== null && agrees(record, station.rainDay),
    );
    return {
      key: 'rain_day',
      value: { mm: record.value, day: record.day, station: records.station, km: toTenth(km) },
      source: table.source,
      at: table.readOn,
      oneSource: !backed,
    };
  }
  const most = mostOf(site.near, 'rainDay');
  if (most === null) {
    const asked = noneNearOn(site, ['noaa']);
    return asked === null
      ? { key: 'rain_day', value: null, ...unknownBy(HELD_BY.rainDay, site.today) }
      : { key: 'rain_day', value: NONE_NEAR, source: HELD_BY.rainDay, at: asked, oneSource: false };
  }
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

/**
 * The lowest and highest air: the weather office's list — whose highest leaves May out at most of
 * its stations (`station-records-in.ts`) — else the nearest station with a long record, else the one
 * that has kept the air longest, if it has kept ten years.
 */
export function heatFact(site: SiteKept): WeatherFact {
  const { pin, area, tables, near, today } = site;
  const withAir = near.filter((station) => station.low !== null && station.high !== null);
  const office = officeRecords(pin, tables, area);
  if (office !== null) {
    const { records, km, table } = office;
    return {
      key: 'heat',
      value: {
        lowC: records.low.c,
        highC: records.high.c,
        station: records.station,
        km: toTenth(km),
      },
      source: table.source,
      at: table.readOn,
      oneSource: withAir.length === 0,
    };
  }
  const long = withAir.filter((each) => each.airDays >= LONG_AIR_DAYS);
  const [station] =
    long.length > 0
      ? long
      : withAir
          .filter((each) => each.airDays >= LEAST_AIR_DAYS)
          .sort((a, b) => b.airDays - a.airDays);
  if (station?.low == null || station.high === null) {
    const asked = noneNearOn(site, ['noaa']);
    return asked === null
      ? { key: 'heat', value: null, ...unknownBy(HELD_BY.heat, today) }
      : { key: 'heat', value: NONE_NEAR, source: HELD_BY.heat, at: asked, oneSource: false };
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
  if (
    heat.key === 'heat' &&
    heat.value !== null &&
    'lowC' in heat.value &&
    heat.value.lowC > WEATHER_NO_SNOW_ABOVE_C
  ) {
    return {
      key: 'snow',
      value: { none: true },
      source: heat.source,
      at: heat.at,
      oneSource: heat.oneSource,
    };
  }
  return { key: 'snow', value: null, ...unknownBy(HELD_BY.snow, today) };
}

const ROSE_SOURCE = 'NASA POWER';

/** Where the wind comes from, by one model: its speed is a range of one. */
export function windRoseFact(
  rose: { value: KeptRose; at: string } | null,
  today: string,
): WeatherFact {
  if (rose === null) return { key: 'wind_rose', value: null, ...unknownBy(ROSE_SOURCE, today) };
  const sides = rose.value.sides.map(({ deg, share, meanMs }) => ({
    deg,
    share,
    lowMs: meanMs,
    highMs: meanMs,
  }));
  return {
    key: 'wind_rose',
    value: { sides, agree: null },
    source: ROSE_SOURCE,
    at: rose.at,
    oneSource: true,
  };
}

const QUAKES_SOURCE = 'USGS';

export function quakesFact(
  pin: Coordinate | null,
  quakes: { value: readonly KeptQuake[]; at: string } | null,
  today: string,
): WeatherFact {
  if (pin === null || quakes === null) {
    return { key: 'quakes', value: null, ...unknownBy(QUAKES_SOURCE, today) };
  }
  const value = quakes.value
    .map((quake) => ({ mag: quake.mag, day: quake.day, km: toTenth(distanceKm(pin, quake)) }))
    .filter((quake) => quake.km <= WEATHER_QUAKE_REACH_KM)
    .sort((a, b) => b.mag - a.mag)
    .slice(0, QUAKES_SHOWN);
  return { key: 'quakes', value, source: QUAKES_SOURCE, at: quakes.at, oneSource: true };
}
