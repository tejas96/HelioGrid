import {
  type Coordinate,
  distanceKm,
  WEATHER_MOST_AIR_C,
  WEATHER_MOST_GUST_MS,
  WEATHER_MOST_RAIN_DAY_MM,
  WEATHER_MOST_SNOW_CM,
  WEATHER_NO_SNOW_ABOVE_C,
  WEATHER_STATION_REACH_KM,
} from '@heliogrid/domain';
import { z } from 'zod';
import { boxRound } from './weather-cells';
import {
  askOf,
  backedAir,
  backedHigh,
  backedRecordOf,
  cmToMm,
  dayOf,
  type KeptAnswer,
  type KeptStation,
  knotsToMs,
  measured,
  mmToCm,
  pastPlace,
  recordOf,
  steadySnow,
  type WeatherSource,
} from './weather-source';

const SEARCH = 'https://www.ncei.noaa.gov/access/services/search/v1/data';
const DATA = 'https://www.ncei.noaa.gov/access/services/data/v1';
/**
 * The stations of each dataset that are read: the nearest that have kept at least `LONG_YEARS` of
 * record, which are the weather offices' own; a short-lived one rarely holds a record, and is read
 * only where too few long ones stand within reach.
 */
const STATIONS_A_DATASET = 3;
const LONG_YEARS = 30;
const BOX_DIGITS = 3;
const YEAR_MS = 31_557_600_000;
/** A station's whole record is up to 5 MB, which NOAA's service takes about 15 s to send. */
const READ_TIMEOUT_MS = 120_000;

const searchSchema = z.object({
  results: z.array(
    z.object({
      location: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
      stations: z.array(z.object({ id: z.string(), name: z.string() })).min(1),
      dataTypes: z.array(z.object({ id: z.string() })).default([]),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }),
  ),
});
type Result = z.infer<typeof searchSchema>['results'][number];
const daysSchema = z.array(z.record(z.string(), z.string()));

type Kind = 'gust' | 'rainDay' | 'low' | 'high' | 'snow';

/** One NOAA dataset: how its stations and days are asked, and how a day's columns read. */
interface Dataset {
  readonly id: string;
  readonly source: string;
  readonly columns: string;
  readonly units: Record<string, string>;
  /** How many years of record one search result stands for. */
  readonly yearsOf: (result: Result) => number;
  readonly read: (row: Readonly<Record<string, string>>) => Readonly<Record<Kind, number | null>>;
}

const FREEZING_F = 32;
const F_A_C = 1.8;
const fahrenheitToC = (f: number | null) => (f === null ? null : (f - FREEZING_F) / F_A_C);
const orNull = (value: number | null, change: (value: number) => number) =>
  value === null ? null : change(value);
/** The hottest air in °F that can be read: GSOD prints Fahrenheit. */
const MOST_AIR_F = 140;
/** A knot is 0.514 m/s: the most a GSOD gust can read. */
const MOST_GUST_KT = 220;
/** How GSOD marks a value it does not have. */
const GSOD_MISSING = { gust: 999.9, air: 9999.9 };

/**
 * Global Summary of the Day: airports worldwide, to August 2025, one search result a station-year.
 * Knots, °F and inches as printed. Its rain is a sum of reports, which falls short of a gauge's
 * day, so the wettest day is read from GHCN-Daily alone.
 */
const GSOD: Dataset = {
  id: 'global-summary-of-the-day',
  source: 'NOAA GSOD',
  columns: 'GUST,MAX,MIN',
  units: {},
  yearsOf: () => 1,
  read: (row) => ({
    gust: orNull(measured(row.GUST, MOST_GUST_KT, GSOD_MISSING.gust), knotsToMs),
    rainDay: null,
    low: fahrenheitToC(measured(row.MIN, MOST_AIR_F, GSOD_MISSING.air)),
    high: fahrenheitToC(measured(row.MAX, MOST_AIR_F, GSOD_MISSING.air)),
    // Its snow depth holds whole seasons of broken rows (snow in Sydney, a metre in Munich): GHCN's
    // and Meteostat's are read instead.
    snow: null,
  }),
};

/** GHCN-Daily: weather offices' daily records, to this week, one search result a station. */
const GHCN: Dataset = {
  id: 'daily-summaries',
  source: 'NOAA GHCN-Daily',
  columns: 'WSFG,TMAX,TMIN,PRCP,SNWD',
  units: { units: 'metric' },
  yearsOf: (result) =>
    result.startDate === undefined || result.endDate === undefined
      ? 0
      : (Date.parse(result.endDate) - Date.parse(result.startDate)) / YEAR_MS,
  read: (row) => ({
    gust: measured(row.WSFG, WEATHER_MOST_GUST_MS),
    rainDay: measured(row.PRCP, WEATHER_MOST_RAIN_DAY_MM),
    low: measured(row.TMIN, WEATHER_MOST_AIR_C),
    high: measured(row.TMAX, WEATHER_MOST_AIR_C),
    snow: orNull(measured(row.SNWD, cmToMm(WEATHER_MOST_SNOW_CM)), mmToCm),
  }),
};

interface Found {
  readonly id: string;
  readonly name: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly years: number;
  /** How many of the dataset's columns it holds: a weather office's station holds them all. */
  readonly columns: number;
}

/**
 * NOAA's station records near a place (`ncei.noaa.gov/access/services`): GSOD and GHCN-Daily, the
 * nearest long-kept stations of each within reach, each read whole. The view picks the record and
 * names the station with its distance from the exact pin.
 */
export class NoaaWeather implements WeatherSource {
  readonly name = 'noaa';

  async ask(place: Coordinate, now: Date): Promise<KeptAnswer> {
    const today = dayOf(now);
    // One ask at a time: the service holds the process to five outside asks at once.
    const value: KeptStation[] = [];
    for (const dataset of [GSOD, GHCN]) {
      for (const station of await this.near(dataset, place, today)) {
        value.push(await this.read(dataset, station, today));
      }
    }
    return { fact: 'stations', value };
  }

  /**
   * The dataset's stations within reach of the place: the long-kept ones that hold the most of what
   * is read — a rain gauge alone holds no air — nearest first.
   */
  private async near(dataset: Dataset, place: Coordinate, today: string): Promise<Found[]> {
    const box = boxRound(place, pastPlace(WEATHER_STATION_REACH_KM));
    const query = new URLSearchParams({
      dataset: dataset.id,
      bbox: [box.north, box.west, box.south, box.east]
        .map((degrees) => degrees.toFixed(BOX_DIGITS))
        .join(','),
      startDate: '1800-01-01T00:00:00',
      endDate: `${today}T23:59:59`,
      limit: '1000',
    });
    const answer = searchSchema.parse(await (await askOf(`${SEARCH}?${query}`)).json());
    const byId = new Map<string, Found>();
    const wanted = new Set(dataset.columns.split(','));
    for (const result of answer.results) {
      const [longitude, latitude] = result.location.coordinates;
      const columns = result.dataTypes.filter((type) => wanted.has(type.id)).length;
      for (const { id, name } of result.stations) {
        const years = (byId.get(id)?.years ?? 0) + dataset.yearsOf(result);
        byId.set(id, { id, name, latitude, longitude, years, columns });
      }
    }
    const within = [...byId.values()]
      .map((station) => ({ ...station, km: distanceKm(place, station) }))
      .filter((station) => station.km <= pastPlace(WEATHER_STATION_REACH_KM));
    const long = within.filter((station) => station.years >= LONG_YEARS);
    const short = within.filter((station) => station.years < LONG_YEARS);
    return [
      ...long.sort((a, b) => b.columns - a.columns || a.km - b.km),
      ...short.sort((a, b) => b.years - a.years),
    ].slice(0, STATIONS_A_DATASET);
  }

  /** One station's whole record, read for its strongest gust, wettest day, air and snow. */
  private async read(dataset: Dataset, station: Found, today: string): Promise<KeptStation> {
    const query = new URLSearchParams({
      dataset: dataset.id,
      stations: station.id,
      dataTypes: dataset.columns,
      startDate: '1800-01-01',
      endDate: today,
      format: 'json',
      ...dataset.units,
    });
    const rows = daysSchema.parse(await (await askOf(`${DATA}?${query}`, READ_TIMEOUT_MS)).json());
    const days = rows.map((row) => {
      const read = dataset.read(row);
      // Snow lies only where the air froze: a depth on a warm day is a broken row.
      const warm = read.low !== null && read.low > WEATHER_NO_SNOW_ABOVE_C;
      return { day: row.DATE ?? '', ...read, snow: warm ? null : read.snow };
    });
    const of = (kind: Kind) => days.map((on) => ({ day: on.day, value: on[kind] }));
    return {
      source: dataset.source,
      name: station.name,
      latitude: station.latitude,
      longitude: station.longitude,
      airDays: days.filter((on) => on.low !== null && on.high !== null).length,
      gust: backedRecordOf(of('gust'), 'most', backedHigh),
      rainDay: backedRecordOf(of('rainDay'), 'most', backedHigh),
      low: backedRecordOf(of('low'), 'least', backedAir),
      high: backedRecordOf(of('high'), 'most', backedAir),
      snow: recordOf(of('snow'), 'most', steadySnow),
    };
  }
}
