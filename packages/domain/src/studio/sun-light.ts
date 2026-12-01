/**
 * The sky and the light by the sun's height (`T-M05-002`, S2.3, the sun board): a real sky by the
 * hour, warm near the horizon when the sun is low, a dusk after it sets (R17); the sun's light warm
 * and long when low, white when high (R13); and never a black scene — the sky's light keeps a floor
 * so every roof can be read with the sun low or gone (H9). The scene mixes the colours; these are
 * the shares it mixes by.
 */

/** The four skies of a day, each a horizon colour and a zenith colour (`scene-sky-*`). */
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

/** A sky between two of the day's skies: `share` of the way from `from` to `to`. */
export interface SceneSky {
  readonly from: SkyPhase;
  readonly to: SkyPhase;
  readonly share: number;
}

/** Up: dawn's warm sky turns to the day's over the first 22°. */
const DAY_FROM_DEG = 22;
/** Down: dusk turns to night over the first 12° under the horizon. */
const NIGHT_FROM_DEG = 12;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function sceneSkyOf(elevationDegrees: number): SceneSky {
  if (elevationDegrees > 0) {
    return { from: 'dawn', to: 'day', share: clamp(elevationDegrees / DAY_FROM_DEG) };
  }
  return { from: 'dusk', to: 'night', share: clamp(-elevationDegrees / NIGHT_FROM_DEG) };
}

/** The light: the sun's and the sky's, as shares of their full strength. */
export interface SceneLight {
  readonly sun: number;
  readonly sky: number;
  /** 0 white, 1 the warm light of sunrise and sunset. */
  readonly warmth: number;
  /** The sun casts shadows only while it is up. */
  readonly shadows: boolean;
}

/** Under this height the sun's light warms and weakens toward the horizon's. */
const WHITE_FROM_DEG = 25;
/** The sun's light at the horizon, and after it sets (a glow, no shadows): shares of full. */
const SUN_LOW = 0.46;
const SUN_SET = 0.14;
/** The sky's light keeps this share even at night: the scene is never black. */
const SKY_FLOOR = 0.73;
const SKY_SET = 0.8;

export function sceneLightOf(elevationDegrees: number): SceneLight {
  if (elevationDegrees <= 0) return { sun: SUN_SET, sky: SKY_SET, warmth: 1, shadows: false };
  const high = clamp(elevationDegrees / WHITE_FROM_DEG);
  return {
    sun: SUN_LOW + (1 - SUN_LOW) * high,
    sky: SKY_FLOOR + (1 - SKY_FLOOR) * high,
    warmth: 1 - high,
    shadows: true,
  };
}
