import { z } from 'zod';

/*
 * The weather at a design's site (`T-M05-005`, the Structure step): one fact a chip, each with its
 * source and the day it was read. Facts only — never a word about the steel. A model's worst gust or
 * worst rain is never one of them: models miss the record by half (`F8-25`).
 *
 * A fact's `value` is `null` where it is not known: no source answered, none holds it here, or the
 * market's pack holds no code facts yet. A new `key` needs its reader shipped one release before the
 * server sends it.
 */

const said = {
  /** Who measured or wrote it: `NOAA GSOD`, `IMD`, `IS 875 Part 3`… A name, never translated. */
  source: z.string(),
  /** The day it was read, `YYYY-MM-DD`. */
  at: z.string().date(),
  /** No second source was found that holds it. */
  oneSource: z.boolean(),
};

const day = z.string().date();
const share = z.number().min(0).max(100);
const ms = z.number().nonnegative();
const km = z.number().nonnegative();
/** The site has no district set: the code's facts need it, and the app never guesses one. */
const needsDistrict = z.object({ needsDistrict: z.literal(true) });

const fact = <K extends string, V extends z.ZodTypeAny>(key: K, value: V) =>
  z.object({ key: z.literal(key), value: value.nullable(), ...said });

export const weatherFactSchema = z.discriminatedUnion('key', [
  /** Where the wind comes from: 16 sides clockwise from north, each with its share of the hours. */
  fact(
    'wind_rose',
    z.object({
      sides: z.array(z.object({ deg: z.number().min(0).lt(360), share, lowMs: ms, highMs: ms })),
      /** How far a second source agrees, 0–100; `null` with one source. */
      agree: share.nullable(),
    }),
  ),
  /**
   * The code's wind: each band of the district, one speed or the two the source joins, and the share
   * of the district it covers. The engineer picks.
   */
  fact(
    'code_wind',
    z.union([
      z.object({
        bands: z.array(z.object({ ms: z.array(ms).min(1), share })),
        code: z.string(),
        years: z.number().int().positive(),
      }),
      needsDistrict,
    ]),
  ),
  /** The strongest gust a station measured, at most 60 km away. */
  fact('gust', z.object({ ms, day, station: z.string(), km })),
  /** Cyclones that passed within 100 km since 1980, nearest first; `ms` is the agency's own wind. */
  fact(
    'cyclones',
    z.array(
      z.object({ name: z.string().nullable(), day, km, ms: ms.nullable(), agency: z.string() }),
    ),
  ),
  /** The wettest day: the weather office's list, else a station's, at most 60 km away. */
  fact('rain_day', z.object({ mm: z.number().nonnegative(), day, station: z.string(), km })),
  /** The worst hour, only where a free official figure exists. */
  fact(
    'rain_hour',
    z.object({ mm: z.number().nonnegative(), years: z.number().positive(), source: z.string() }),
  ),
  /** The lowest and highest air of one station. */
  fact('heat', z.object({ lowC: z.number(), highC: z.number(), station: z.string(), km })),
  /** The deepest snow a station measured; `none` where the air never fell under 2 °C. */
  fact(
    'snow',
    z.union([z.object({ cm: z.number().nonnegative(), day }), z.object({ none: z.literal(true) })]),
  ),
  /** How far the sea is; past the search's reach, only that it is farther. */
  fact('sea_km', z.union([z.object({ km }), z.object({ moreThanKm: km })])),
  /** The code's earthquake zones of the district, each with its share. */
  fact(
    'quake_zone',
    z.union([
      z.object({ zones: z.array(z.object({ zone: z.string(), share })), code: z.string() }),
      needsDistrict,
    ]),
  ),
  /** The strongest past quakes within 300 km, strongest first. */
  fact('quakes', z.array(z.object({ mag: z.number(), day, km }))),
]);
export type WeatherFact = z.infer<typeof weatherFactSchema>;
export type WeatherFactKey = WeatherFact['key'];

export const siteWeatherSchema = z.object({
  /** Outside sources are still being asked: the studio asks again after 5, 15 and 30 s. */
  asking: z.boolean(),
  /** The day of this answer, `YYYY-MM-DD`. */
  asOf: z.string().date(),
  facts: z.array(weatherFactSchema),
});
export type SiteWeatherWire = z.infer<typeof siteWeatherSchema>;
