import type { WeatherFact } from '@heliogrid/contracts';
import {
  type Coordinate,
  distanceToLinesKm,
  WEATHER_CYCLONE_KT,
  WEATHER_CYCLONE_REACH_KM,
  WEATHER_CYCLONES_SINCE_YEAR,
  WEATHER_SEA_REACH_KM,
} from '@heliogrid/domain';
import { cellsRound, coarseRing, decodeLine, reachPastRings } from './weather-cells';
import { dayOf, knotsToMs, toTenth } from './weather-source';

/*
 * What our own weather tables say near the EXACT pin (`T-M05-005`): the cyclones that passed, and how
 * far the sea is. Read at every view, so a storm added to the table shows at the next one.
 */

const CYCLONES_SHOWN = 20;

/** One kept point of a cyclone's track. */
export interface StormAt {
  readonly stormId: string;
  readonly name: string | null;
  readonly at: Date;
  readonly latitude: number;
  readonly longitude: number;
  readonly windKt: number | null;
  readonly agency: string | null;
}

/** The first moment a view names cyclones from. */
export const cyclonesSince = () => new Date(Date.UTC(WEATHER_CYCLONES_SINCE_YEAR, 0, 1));

/**
 * How far round the pin a view reads tracks: past the cyclones' own reach, so a segment that passes
 * near has both its ends read, though its points lie six hours apart.
 */
const TRACK_READ_KM = 2 * WEATHER_CYCLONE_REACH_KM;

/** The storm table's cells a view reads round the pin. */
export const stormCellsRound = (pin: Coordinate) => cellsRound(pin, TRACK_READ_KM, 'storm');

type Cyclones = NonNullable<Extract<WeatherFact, { key: 'cyclones' }>['value']>;

/** The stronger end of a track's segment: the storm as it passed. */
const strongerOf = (a: StormAt, b: StormAt) => ((b.windKt ?? -1) > (a.windKt ?? -1) ? b : a);

/** Two points farther apart in time are not joined: the storm left the cells read, then came back. */
const SEGMENT_MS = 21_600_000;

/** Where one storm's track came nearest the pin: the segment, between its points, not a point. */
function nearestPass(pin: Coordinate, track: readonly StormAt[]) {
  let best: { km: number; point: StormAt } | null = null;
  for (const [at, point] of track.entries()) {
    const before = track[at - 1];
    const previous =
      before !== undefined && point.at.getTime() - before.at.getTime() <= SEGMENT_MS
        ? before
        : point;
    const km = distanceToLinesKm(pin, [[previous, point]]) ?? Number.POSITIVE_INFINITY;
    if (best === null || km < best.km) best = { km, point: strongerOf(previous, point) };
  }
  return best;
}

/**
 * Each cyclone whose track passed within reach at cyclone strength, where it came nearest, nearest
 * first; the wind is the agency's at the stronger end of that stretch.
 */
export function cyclonesNear(pin: Coordinate, points: readonly StormAt[]): Cyclones {
  const tracks = new Map<string, StormAt[]>();
  for (const point of points)
    tracks.set(point.stormId, [...(tracks.get(point.stormId) ?? []), point]);
  const passes = [...tracks.values()].flatMap((track) => {
    const pass = nearestPass(
      pin,
      [...track].sort((a, b) => a.at.getTime() - b.at.getTime()),
    );
    const strong = (pass?.point.windKt ?? 0) >= WEATHER_CYCLONE_KT;
    return pass !== null && strong && pass.km <= WEATHER_CYCLONE_REACH_KM ? [pass] : [];
  });
  return passes
    .sort((a, b) => a.km - b.km)
    .slice(0, CYCLONES_SHOWN)
    .map(({ point, km }) => ({
      name: point.name,
      day: dayOf(point.at),
      km: toTenth(km),
      ms: point.windKt === null ? null : toTenth(knotsToMs(point.windKt)),
      agency: point.agency ?? '',
    }));
}

/** The coast's lines in some cells of one level, encoded as `coastline` keeps them. */
export type CoastLinesIn = (
  level: 'fine' | 'coarse',
  cells: readonly number[],
) => Promise<readonly string[]>;

/** Within this of the coarse coast, the fine one gives the true number. */
const FINE_WITHIN_KM = 30;
/** The coarse coast is drawn to 500 m: the fine one is read this much past it. */
const COARSE_SLACK_KM = 1;

const nearestIn = (pin: Coordinate, lines: readonly string[]) =>
  distanceToLinesKm(pin, lines.map(decodeLine)) ?? Number.POSITIVE_INFINITY;

/**
 * How far the sea is: the coarse coast read ring by ring round the pin, on while the next ring could
 * hold a nearer line, and the fine coast read where the nearest is close enough to matter.
 */
export async function seaFrom(
  pin: Coordinate,
  linesIn: CoastLinesIn,
): Promise<{ km: number } | { moreThanKm: number }> {
  let best = Number.POSITIVE_INFINITY;
  for (let ring = 0; ; ring += 1) {
    best = Math.min(best, nearestIn(pin, await linesIn('coarse', coarseRing(pin, ring))));
    const beyond = reachPastRings(pin, ring);
    if (best <= beyond) break;
    if (beyond >= WEATHER_SEA_REACH_KM) return { moreThanKm: WEATHER_SEA_REACH_KM };
  }
  if (best > WEATHER_SEA_REACH_KM) return { moreThanKm: WEATHER_SEA_REACH_KM };
  if (best > FINE_WITHIN_KM) return { km: toTenth(best) };
  const fineCells = cellsRound(pin, best + COARSE_SLACK_KM, 'fine');
  const fine = nearestIn(pin, await linesIn('fine', fineCells));
  // The fine coast is the true one; the coarse may stand up to 500 m off it either way.
  return { km: toTenth(Number.isFinite(fine) ? fine : best) };
}
