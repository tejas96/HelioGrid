import type { Coordinate } from '@heliogrid/domain';
import { z } from 'zod';

/**
 * The outside sources of a site's weather (`T-M05-005`), all free and keyless. Each is asked for a
 * PLACE — the pin rounded to a tenth of a degree, the only point that leaves us — answers one fact,
 * and REJECTS when it does not answer: the api keeps nothing then, and the fact stays unknown.
 */
export const WEATHER_SOURCE_NAMES = ['nasa_power', 'noaa', 'meteostat', 'usgs'] as const;
export type WeatherSourceName = (typeof WEATHER_SOURCE_NAMES)[number];

/** Half a place's diagonal: a pin lies at most this far from its place. */
const PLACE_SLACK_KM = 8;

/** How far round a place a source looks for a fact that counts `reachKm` round the exact pin. */
export const pastPlace = (reachKm: number) => reachKm + PLACE_SLACK_KM;

const day = z.string().date();
/** A record and its day. */
const record = z.object({ value: z.number(), day }).nullable();
export type DayRecord = z.infer<typeof record>;

/** One side of the wind rose: its share of the hours, %, and the mean speed from it, m/s. */
const ROSE_SIDES = 16;
const roseSchema = z.object({
  sides: z
    .array(z.object({ deg: z.number(), share: z.number(), meanMs: z.number() }))
    .length(ROSE_SIDES),
});

/**
 * What one station measured, at its own point: each record with its day, or `null`. The gust in m/s,
 * the wettest day in mm, the air in °C, the snow in cm.
 */
const stationSchema = z.object({
  /** Who keeps the record: `NOAA GSOD`, `NOAA GHCN-Daily`, `Meteostat`. */
  source: z.string(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  /** The days it holds both a lowest and a highest air for: how long its record runs. */
  airDays: z.number().int().nonnegative(),
  gust: record,
  rainDay: record,
  low: record,
  high: record,
  snow: record,
});

const quakeSchema = z.object({
  mag: z.number(),
  day,
  latitude: z.number(),
  longitude: z.number(),
});

/** A source's answer as `site_weather` keeps it: the place's, never the pin's. */
export const keptAnswerSchema = z.discriminatedUnion('fact', [
  z.object({ fact: z.literal('wind_rose'), value: roseSchema.nullable() }),
  z.object({ fact: z.literal('stations'), value: z.array(stationSchema) }),
  z.object({ fact: z.literal('quakes'), value: z.array(quakeSchema) }),
]);
export type KeptAnswer = z.infer<typeof keptAnswerSchema>;
export type KeptRose = z.infer<typeof roseSchema>;
export type KeptStation = z.infer<typeof stationSchema>;
export type KeptQuake = z.infer<typeof quakeSchema>;

export interface WeatherSource {
  readonly name: WeatherSourceName;
  /** What the source holds for a place. */
  ask(place: Coordinate, now: Date): Promise<KeptAnswer>;
}

/** The sources a place is asked of; none under TEST, where no suite may reach a third party. */
export const WEATHER_SOURCES = Symbol('WEATHER_SOURCES');

/** A source that does not answer in this long is not waited for: the fact waits for the next view. */
const ASK_TIMEOUT_MS = 30_000;

/**
 * One outbound ask of a weather source or one of its files; any answer but a 2xx rejects. `timeoutMs`
 * holds the body too, so a file is given time to arrive whole.
 */
export async function askOf(
  address: string,
  timeoutMs = ASK_TIMEOUT_MS,
  headers: Record<string, string> = {},
): Promise<Response> {
  // biome-ignore lint/style/noRestrictedGlobals: an outbound call to a public weather service, not our wire; no typed client exists for it
  const answer = await fetch(address, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!answer.ok) throw new Error(`${new URL(address).host} answered ${answer.status}`);
  return answer;
}

/** `YYYY-MM-DD`. */
const DATE_LENGTH = 10;
/** The day of a moment, `YYYY-MM-DD`, as every weather fact names one. */
export const dayOf = (at: Date) => at.toISOString().slice(0, DATE_LENGTH);

const TENTHS = 10;
/** A figure to its tenth: as fine as a station prints one. */
export const toTenth = (value: number) => Math.round(value * TENTHS) / TENTHS;

const KNOT_MS = 0.514444;
export const knotsToMs = (knots: number) => knots * KNOT_MS;

const MM_A_CM = 10;
export const mmToCm = (mm: number) => mm / MM_A_CM;
export const cmToMm = (cm: number) => cm * MM_A_CM;

/** A value as a source prints it, or `null` for none, its "missing" mark, or one past what can be. */
export function measured(text: string | undefined, most: number, missing?: number): number | null {
  if (text === undefined || text.trim() === '') return null;
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value) || value === missing || Math.abs(value) > most) return null;
  return value;
}

/** Snow lies for days: a depth is not a record unless the day before or after held half of it. */
export const steadySnow = (value: number, neighbour: number) => 2 * neighbour >= value;

/**
 * The record in a station's days: the most, or the least, with its day. With `steady`, a value
 * counts only when the reading before or after it agrees with it, so one broken row is no record.
 */
export function recordOf(
  days: readonly { readonly day: string; readonly value: number | null }[],
  pick: 'most' | 'least',
  steady?: (value: number, neighbour: number) => boolean,
): DayRecord {
  const read = days.flatMap(({ day: on, value }) => (value === null ? [] : [{ value, day: on }]));
  let best: DayRecord = null;
  for (const [at, reading] of read.entries()) {
    const { value } = reading;
    if (best !== null && (pick === 'most' ? value <= best.value : value >= best.value)) continue;
    const before = read[at - 1]?.value;
    const after = read[at + 1]?.value;
    const backed =
      steady === undefined ||
      (before !== undefined && steady(value, before)) ||
      (after !== undefined && steady(value, after));
    if (backed) best = reading;
  }
  return best;
}

/** How a station's record is backed by its own next record on another day. */
export type BackedBy = (record: number, next: number) => boolean;

/**
 * A gust or a wettest day stands alone by nature, so no neighbouring day can back it: one more than
 * this many times the station's next record on another day is a broken reading (Yokosuka's 99.7 m/s
 * beside its 49.3).
 */
const RUNNER_UP_SHARE = 0.6;
export const backedHigh: BackedBy = (record, next) => next >= RUNNER_UP_SHARE * record;

/** The air's record is backed when the station's next record on another day is this close, °C. */
const AIR_RUNNER_UP_C = 3;
export const backedAir: BackedBy = (record, next) => Math.abs(record - next) <= AIR_RUNNER_UP_C;

/**
 * The most, or the least, of a station's days that its next record on another day backs, with
 * its day; `null` where no reading is backed.
 */
export function backedRecordOf(
  days: readonly { readonly day: string; readonly value: number | null }[],
  pick: 'most' | 'least',
  backed: BackedBy,
): DayRecord {
  const read = days
    .flatMap(({ day: on, value }) => (value === null ? [] : [{ value, day: on }]))
    .sort((a, b) => (pick === 'most' ? b.value - a.value : a.value - b.value));
  for (const [at, reading] of read.entries()) {
    const next = read.slice(at + 1).find((other) => other.day !== reading.day);
    if (next !== undefined && backed(reading.value, next.value)) return reading;
  }
  return null;
}
