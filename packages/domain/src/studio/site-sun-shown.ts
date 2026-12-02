import type { SiteFarLine } from './site-heights';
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

/**
 * A stretch of a day the roof is in shade: its clock times, and where it lies on the day line as
 * shares of it, sunrise 0 to sunset 1.
 */
export interface SunShade {
  readonly from: SunClock;
  readonly to: SunClock;
  readonly fromShare: number;
  readonly toShare: number;
}

/**
 * What the time strip's shade line shows (board frames 3, 8 and 9): the roof's shade on the day
 * picked — in doubt where the height map stands far above or below the roof, `heightFar`; the site
 * data on its way, or not come; or — no height data for this roof — no line.
 */
export type SunShadeShown =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed' }
  | { readonly kind: 'none' }
  | {
      readonly kind: 'known';
      readonly stretches: readonly SunShade[];
      readonly heightFar: SiteFarLine | null;
    };

/**
 * The height map far above or below the roof the shade is read for (D3): which way, the map's
 * height for the roof — what "Use it" sets — and how far it stands off.
 */
export interface SunShadeFar {
  readonly roof: number;
  readonly line: SiteFarLine;
  readonly mapM: number;
  readonly byM: number;
}

/** The shade line for a roof's shade as worked (`null`: not worked), by how the site data's read stands. */
export function sunShadeShownOf(
  read: 'loading' | 'failed' | 'ready',
  stretches: readonly SunShade[] | null,
  heightFar: SiteFarLine | null = null,
): SunShadeShown {
  if (stretches !== null) return { kind: 'known', stretches, heightFar };
  if (read === 'loading') return { kind: 'loading' };
  return read === 'failed' ? { kind: 'failed' } : { kind: 'none' };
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
 * The Sunlight key (board G24, S1.3): from the shadiest metre to the sunniest — of every roof, and
 * of the street as far as it is worked (S2.6) — each end rounded out to the whole per cent so every
 * metre lies inside; `null` with no metre yet.
 */
export function sunlightKeyOf(
  sunlight: Readonly<Record<string, RoofSunlight>> | null,
  street: ArrayLike<number> = [],
): SunlightKey | null {
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const roof of Object.values(sunlight ?? {})) {
    for (const { share } of roof.cells) {
      low = Math.min(low, share);
      high = Math.max(high, share);
    }
  }
  for (let i = 0; i < street.length; i += 1) {
    const share = street[i] ?? Number.NaN;
    // A metre not worked yet, or with no ground, is NaN and counts for nothing.
    if (share < low) low = share;
    if (share > high) high = share;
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
 * The roof the shade line and the sun chart are read for (P1): the roof whose sheet was opened
 * last — in LiDAR too, where a tap opens the studio's own sheet — while it still stands, else the
 * first roof. By its id, so a delete or an Undo of that roof drops back to the first.
 */
export function sunChartRoofOf(
  roofs: readonly { readonly id: string }[],
  openedLast: string | null,
): number {
  return Math.max(0, openedLast === null ? 0 : roofs.findIndex((roof) => roof.id === openedLast));
}

/**
 * A share of the year's sun in kWh per kWp, before system losses (S2.6, R20): the place's yield of
 * 1 kWp at the optimal tilt — the proposal's own figure — times the share, to the whole kWh;
 * `null` where the place has no yield.
 */
export function sunYieldOf(share: number, yieldPerKwp: number | null): number | null {
  return yieldPerKwp === null ? null : Math.round(share * yieldPerKwp);
}
