import { sunIsUp } from './site-sun';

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

/**
 * The two skies that stay: the full day's and deep night's. Each is one object, so through the
 * middle of a day, where the sky does not change, a play has nothing to draw again.
 */
const DAY_SKY: SceneSky = { from: 'dawn', to: 'day', share: 1 };
const NIGHT_SKY: SceneSky = { from: 'dusk', to: 'night', share: 1 };

export function sceneSkyOf(elevationDegrees: number): SceneSky {
  if (sunIsUp(elevationDegrees)) {
    const share = clamp(elevationDegrees / DAY_FROM_DEG);
    return share === 1 ? DAY_SKY : { from: 'dawn', to: 'day', share };
  }
  const share = clamp(-elevationDegrees / NIGHT_FROM_DEG);
  return share === 1 ? NIGHT_SKY : { from: 'dusk', to: 'night', share };
}

/** The light: the sun's and the sky's, as shares of their full strength. */
export interface SceneLight {
  readonly sun: number;
  readonly sky: number;
  /** 0 white, 1 the warm light of sunrise and sunset. */
  readonly warmth: number;
  /**
   * How deep a shadow's shade is, as a share of its full depth: full with the sun well up, fading
   * to nothing as it comes down to the ground's own level — a sun on the horizon lights from the
   * side and lays no endless shadow, and the end of the day line has no jump.
   */
  readonly shade: number;
  /** The sun casts shadows while they have any shade. */
  readonly shadows: boolean;
  /** The sun is up, by the one horizon (`sunIsUp`): the day's light, not the glow after sunset. */
  readonly up: boolean;
}

/** Under this height the sun's light warms and weakens toward the horizon's. */
const WHITE_FROM_DEG = 25;
/** The sun's light at the horizon, and after it sets (a glow, no shadows): shares of full. */
const SUN_LOW = 0.46;
const SUN_SET = 0.14;
/** The sky's light keeps this share even at night: the scene is never black. */
const SKY_FLOOR = 0.73;
const SKY_SET = 0.8;
/** From this height up a shadow has its full shade; under it the shade fades to none at 0°. */
const SHADE_FULL_FROM_DEG = 8;

export function sceneLightOf(elevationDegrees: number): SceneLight {
  if (!sunIsUp(elevationDegrees)) {
    return { sun: SUN_SET, sky: SKY_SET, warmth: 1, shade: 0, shadows: false, up: false };
  }
  const high = clamp(elevationDegrees / WHITE_FROM_DEG);
  const shade = clamp(elevationDegrees / SHADE_FULL_FROM_DEG);
  return {
    sun: SUN_LOW + (1 - SUN_LOW) * high,
    sky: SKY_FLOOR + (1 - SKY_FLOOR) * high,
    warmth: 1 - high,
    shade,
    shadows: shade > 0,
    up: true,
  };
}
