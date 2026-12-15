import { gunzipSync } from 'node:zlib';
import {
  type Coordinate,
  distanceKm,
  WEATHER_MOST_GUST_MS,
  WEATHER_MOST_SNOW_CM,
  WEATHER_STATION_REACH_KM,
} from '@heliogrid/domain';
import { z } from 'zod';
import {
  askOf,
  backedHigh,
  backedRecordOf,
  cmToMm,
  type KeptAnswer,
  type KeptStation,
  measured,
  mmToCm,
  pastPlace,
  recordOf,
  steadySnow,
  type WeatherSource,
} from './weather-source';

const BULK = 'https://bulk.meteostat.net/v2';
/** The station list is 800 KB and changes slowly: one read a day per api process. */
const LIST_KEPT_MS = 86_400_000;
const STATIONS_READ = 2;
/** A station's hours since the 1930s are up to 6 MB packed. */
const READ_TIMEOUT_MS = 120_000;
const KMH_A_MS = 3.6;
const kmhToMs = (kmh: number) => kmh / KMH_A_MS;

const listSchema = z.array(
  z.object({
    id: z.string(),
    name: z.object({ en: z.string() }),
    location: z.object({ latitude: z.number(), longitude: z.number() }),
    inventory: z.object({ hourly: z.object({ start: z.string().nullable() }) }),
  }),
);
type Listed = z.infer<typeof listSchema>[number];

/** The columns of an hourly file, which has no header row. */
const COLUMN = { date: 0, snow: 6, gust: 9 } as const;

/**
 * Meteostat's measured hours (`bulk.meteostat.net`, CC BY): the `obs` files only, since the others
 * fill gaps from a model. Read for the strongest gust and the deepest snow of the nearest stations;
 * the air is NOAA's, whose days hold each day's true lowest and highest, which hours miss.
 */
export class MeteostatWeather implements WeatherSource {
  readonly name = 'meteostat';
  private list: { readonly read: number; readonly stations: readonly Listed[] } | null = null;

  async ask(place: Coordinate, now: Date): Promise<KeptAnswer> {
    const near = (await this.stations(now.getTime()))
      .filter((station) => station.inventory.hourly.start !== null)
      .map((station) => ({ station, km: distanceKm(place, station.location) }))
      .filter(({ km }) => km <= pastPlace(WEATHER_STATION_REACH_KM))
      .sort((a, b) => a.km - b.km)
      .slice(0, STATIONS_READ);
    // One ask at a time: the service holds the process to five outside asks at once.
    const value: KeptStation[] = [];
    for (const { station } of near) value.push(await this.read(station));
    return { fact: 'stations', value };
  }

  private async stations(now: number): Promise<readonly Listed[]> {
    if (this.list !== null && now - this.list.read < LIST_KEPT_MS) return this.list.stations;
    const zipped = Buffer.from(await (await askOf(`${BULK}/stations/lite.json.gz`)).arrayBuffer());
    const stations = listSchema.parse(JSON.parse(gunzipSync(zipped).toString('utf8')));
    this.list = { read: now, stations };
    return stations;
  }

  private async read(station: Listed): Promise<KeptStation> {
    const address = `${BULK}/hourly/obs/${encodeURIComponent(station.id)}.csv.gz`;
    const zipped = Buffer.from(await (await askOf(address, READ_TIMEOUT_MS)).arrayBuffer());
    const hours = gunzipSync(zipped)
      .toString('utf8')
      .split('\n')
      .map((line) => line.split(','));
    const of = (column: number, most: number, change: (value: number) => number) =>
      hours.map((cells) => {
        const value = measured(cells[column], most);
        return { day: cells[COLUMN.date] ?? '', value: value === null ? null : change(value) };
      });
    return {
      source: 'Meteostat',
      name: station.name.en,
      latitude: station.location.latitude,
      longitude: station.location.longitude,
      airDays: 0,
      gust: backedRecordOf(
        of(COLUMN.gust, WEATHER_MOST_GUST_MS * KMH_A_MS, kmhToMs),
        'most',
        backedHigh,
      ),
      // Hours alone hold no day's total: the wettest day is read from NOAA's daily records.
      rainDay: null,
      low: null,
      high: null,
      snow: recordOf(of(COLUMN.snow, cmToMm(WEATHER_MOST_SNOW_CM), mmToCm), 'most', steadySnow),
    };
  }
}
