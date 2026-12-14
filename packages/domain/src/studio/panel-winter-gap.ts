import type { Coordinate } from '../format/areas';
import type { PanelMarketFacts } from '../format/panel-facts';
import { sunAt } from './sun';

/**
 * How far one row's shade reaches behind it at its longest (`T-M05-004`): the winter solstice of the
 * site's half of the world, through the hours the market counts, in the sun's own time.
 */

const RADIANS = Math.PI / 180;
const HOUR_MS = 3_600_000;
const DEGREES_PER_HOUR = 15;
/** The solstices: 21 June, 21 December. */
const JUNE = 5;
const DECEMBER = 11;
const SOLSTICE_DAY = 21;
/** The shade is read this often, in hours. */
const STEP_H = 0.5;
/** A sun this low casts no shade worth a gap. */
const LEAST_SUN_DEG = 1;

export type WinterGap = (riseM: number, turnDeg: number) => number;

/**
 * How far the shade reaches behind a row whose high edge stands `riseM` over the next row's low edge,
 * its low edge looking `turnDeg`: the gap that keeps the next row out of it, however long.
 */
export function winterShadeOf(place: Coordinate, facts: PanelMarketFacts, year: number): WinterGap {
  const month = place.latitude >= 0 ? DECEMBER : JUNE;
  const suns: { readonly run: number; readonly azimuth: number }[] = [];
  const { from, to } = facts.winterHours;
  for (let hour = from; hour <= to + 1e-9; hour += STEP_H) {
    const at =
      Date.UTC(year, month, SOLSTICE_DAY) + (hour - place.longitude / DEGREES_PER_HOUR) * HOUR_MS;
    const sun = sunAt(place, at);
    if (sun.elevationDegrees < LEAST_SUN_DEG) continue;
    suns.push({
      run: 1 / Math.tan(sun.elevationDegrees * RADIANS),
      azimuth: sun.azimuthDegrees * RADIANS,
    });
  }
  return (riseM, turnDeg) => {
    if (riseM <= 0) return 0;
    const turn = turnDeg * RADIANS;
    return suns.reduce(
      (far, sun) => Math.max(far, riseM * sun.run * Math.cos(sun.azimuth - turn)),
      0,
    );
  };
}

/** The gap a layout keeps behind such a row: clear of that shade, and never more than the market's longest. */
export function winterGapOf(place: Coordinate, facts: PanelMarketFacts, year: number): WinterGap {
  const shadeOf = winterShadeOf(place, facts, year);
  return (riseM, turnDeg) =>
    Math.max(0, Math.min(shadeOf(riseM, turnDeg), riseM * facts.winterGapRises));
}
