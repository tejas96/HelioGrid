import type { StudioWeatherWords } from '@heliogrid/i18n';
import type { MarketFormat } from '@heliogrid/ui';

/**
 * The weather's figures as a reader reads them (`T-M05-005`): each in the reader's grouping with its
 * unit, km/h, km, mm, °C, %, one unit a screen.
 */

export interface Say {
  readonly words: StudioWeatherWords;
  readonly format: MarketFormat;
}

/** A speed already in whole km/h. */
export const speed = ({ format }: Say, value: number): string => format.withUnit(value, 'km/h');
export const km = ({ format }: Say, value: number): string => format.withUnit(value, 'km');
export const mm = ({ format }: Say, value: number): string => format.withUnit(value, 'mm');
export const celsius = ({ format }: Say, value: number): string => format.withUnit(value, '°C');
export const percent = ({ format }: Say, value: number): string => format.withUnit(value, '%');

/** One speed of the code, or the two the source joins: "140 or 158 km/h". */
export function bandWind(say: Say, speeds: readonly number[]): string {
  const [low, high] = [speeds[0] ?? 0, speeds.at(-1) ?? 0];
  if (low === high) return say.format.withUnit(low, 'km/h');
  return say.words.storm.either(say.format.number(low), say.format.withUnit(high, 'km/h'));
}

/** A growth of a few millimetres keeps one decimal under 1 mm, so it never reads as none. */
export const growth = ({ format }: Say, value: number): string =>
  format.withUnit(value, 'mm', { maximumFractionDigits: value < 1 ? 1 : 0 });

/** A 3D mark's words: the longest bar's growth, the snow's depth. */
export const barMarkOf = (say: Say, lengthM: number, growthMm: number): string =>
  say.words.heat.mark(say.format.withUnit(lengthM, 'm'), growth(say, growthMm));
