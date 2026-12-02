'use client';
import type { SiteDataWire } from '@heliogrid/contracts';
import {
  type CalendarDay,
  type Coordinate,
  type Read,
  type SiteFit,
  type SiteFitLine,
  type StudioDocument,
  type SunChart,
  type SunShadeShown,
  sunChartRoofOf,
  sunShadeShownOf,
} from '@heliogrid/domain';
import { useMemo, useState } from 'react';
import { sunShadeFor } from './site-surface';

const NO_ROOFS: StudioDocument['roofs'] = [];

/**
 * The height map far above or below the roof the shade is read for (D3): which way, the map's
 * height for the roof — what "Use it" sets — and how far it stands off.
 */
export interface SunShadeFar {
  readonly roof: number;
  readonly line: Exclude<SiteFitLine, 'unclear'>;
  readonly mapM: number;
  readonly byM: number;
}

/**
 * The time strip's shade line (board frames 3, 8 and 9): which roof it is read for — the roof whose
 * sheet was opened last while it still stands, else the first (P1) — and that roof's shade on the
 * day picked, by the one shade model the chart reads (P2). The same object while the day, the roof
 * and the site stay, so a slide or a play leaves the line as it is.
 */
export function useSunShade(input: {
  readonly document: StudioDocument | null;
  readonly roofSheet: { readonly roof: number } | null;
  readonly site: {
    readonly read: Read<SiteDataWire>;
    readonly sunChartOf: (roof: number) => SunChart | null;
    readonly fitOf: (
      roof: number,
      metres: number,
    ) => (SiteFit & { readonly line: SiteFitLine }) | null;
  };
  /** Each roof's height as it stands. */
  readonly heights: readonly { readonly metres: number }[];
  readonly pin: Coordinate | null;
  /** The day picked; `null` while the strip is closed: nothing is worked for a strip not shown. */
  readonly date: CalendarDay | null;
}): {
  readonly sunChartRoof: number;
  readonly sunShade: SunShadeShown;
  readonly sunShadeFar: SunShadeFar | null;
} {
  const { roofSheet, pin, date } = input;
  const roofs = input.document?.roofs ?? NO_ROOFS;
  const openId = roofSheet === null ? null : (roofs[roofSheet.roof]?.id ?? null);
  // The roof opened last, carried from render to render as state, by its id: a delete or an Undo
  // of that roof finds no such id and the line is the first roof's again.
  const [lastId, setLastId] = useState<string | null>(null);
  if (openId !== null && openId !== lastId) setLastId(openId);
  const sunChartRoof = sunChartRoofOf(roofs, openId ?? lastId);
  const { read, sunChartOf, fitOf } = input.site;
  // The map far above or below that roof as it stands (D3): its shade is in doubt, and said so.
  const standsM = input.heights[sunChartRoof]?.metres;
  const sunShadeFar = useMemo(() => {
    const fit = standsM === undefined ? null : fitOf(sunChartRoof, standsM);
    return fit === null || fit.line === 'unclear'
      ? null
      : { roof: sunChartRoof, line: fit.line, mapM: fit.mapM, byM: fit.byM };
  }, [fitOf, sunChartRoof, standsM]);
  const heightFar = sunShadeFar?.line ?? null;
  const sunShade = useMemo(() => {
    const data = read.kind === 'ready' ? read.value : null;
    const chart = date === null || pin === null || data === null ? null : sunChartOf(sunChartRoof);
    const stretches =
      chart === null || data === null || pin === null || date === null
        ? null
        : sunShadeFor(chart, data, pin, date);
    // A site with no data answered: it is `ready` with nothing to work the shade from.
    const stands = read.kind === 'failed' || read.kind === 'loading' ? read.kind : 'ready';
    return sunShadeShownOf(stands, stretches, heightFar);
  }, [read, sunChartOf, sunChartRoof, pin, date, heightFar]);
  return { sunChartRoof, sunShade, sunShadeFar };
}
