import type { CalendarDay } from './site-sun';
import type { SunClock } from './site-sun-bar';
import type { SunPosition } from './sun';

/**
 * What the sun chart and sunlight show (`T-M05-002`, part g, board G10 and G24), as the screens
 * read them; the kernel works them out.
 */

/** A skyline as the chart draws it: the angle above the horizon each `stepDeg` from north. */
export interface SkylineAngles {
  readonly stepDeg: number;
  readonly elevationsDeg: readonly number[];
}

/** The chart's three days: the solstices and the March equinox. */
export const SUN_CHART_DAYS = ['june', 'march', 'december'] as const;
export type SunChartDay = (typeof SUN_CHART_DAYS)[number];

export interface SunChartCurvePoint extends SunPosition {
  /** A whole hour of the site's clock: the chart marks it with a dot. */
  readonly onHour: boolean;
}

export interface SunChartDayLine {
  readonly key: SunChartDay;
  readonly on: CalendarDay;
  /** The sun over the horizon that day, a point each 5 minutes. */
  readonly curve: readonly SunChartCurvePoint[];
  /** When the roof is in shade, from and to. */
  readonly shade: readonly { readonly from: SunClock; readonly to: SunClock }[];
}

export interface SunChart {
  /** The near skyline and the far one joined: what the roof sees. */
  readonly skyline: SkylineAngles;
  /** The far hills alone, dashed on the chart; `null` where PVGIS had none. */
  readonly far: SkylineAngles | null;
  readonly days: readonly SunChartDayLine[];
}

/** One roof's sunlight: a share for each metre of it, at the metre's middle. */
export interface RoofSunlight {
  readonly cellM: number;
  readonly cells: readonly {
    readonly east: number;
    readonly north: number;
    readonly share: number;
  }[];
}

/** The Sunlight key's two ends: the site's lowest and highest share. */
export interface SunlightKey {
  readonly low: number;
  readonly high: number;
}

const PER_CENT = 100;
/** A share is read to a millionth of a per cent before it is rounded: 0.07 is 7 %, not 8 %. */
const READ_TO = 1e6;
const perCent = (share: number) => Math.round(share * PER_CENT * READ_TO) / READ_TO;

/**
 * The Sunlight key (board G24): from the shadiest metre of every roof to the sunniest, each end
 * rounded out to the whole per cent so every metre lies inside; `null` with no metre yet.
 */
export function sunlightKeyOf(
  sunlight: Readonly<Record<string, RoofSunlight>> | null,
): SunlightKey | null {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const roof of Object.values(sunlight ?? {})) {
    for (const { share } of roof.cells) {
      low = Math.min(low, share);
      high = Math.max(high, share);
    }
  }
  if (low > high) return null;
  return {
    low: Math.floor(perCent(low)) / PER_CENT,
    high: Math.ceil(perCent(high)) / PER_CENT,
  };
}

/** Where a metre's share sits on the key, 0 (its shade end) to 1 (its sun end). */
export function sunlightKeyAt(key: SunlightKey, share: number): number {
  const span = key.high - key.low;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (share - key.low) / span));
}

/**
 * The roof the sun chart is seen from: in LiDAR the picked roof — the one its height slider sets,
 * else the first picked; else the roof whose sheet is open; else the first roof.
 */
export function sunChartRoofOf(input: {
  readonly lidarOn: boolean;
  readonly heightRoof: { readonly index: number } | null;
  readonly picked: readonly number[];
  readonly sheet: { readonly roof: number } | null;
}): number {
  const lidar = input.lidarOn ? (input.heightRoof?.index ?? input.picked[0] ?? null) : null;
  return lidar ?? input.sheet?.roof ?? 0;
}
