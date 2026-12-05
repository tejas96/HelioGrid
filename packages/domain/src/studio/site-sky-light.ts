import type { ProvenanceTier } from '../format/qualified';

/**
 * The sky's light on the one shade model (`site-sun-blockers.ts`): the share of a level roof's
 * light that comes from the sky, not the sun's disc.
 */

/** The sky's share of a level roof's light where PVGIS gave none for the place. */
export const SKY_SHARE_ASSUMED = 0.2;

/** The share of a level roof's light that comes from the sky, not the sun's disc, and its tier. */
export interface SkyLight {
  readonly share: number;
  readonly tier: ProvenanceTier;
}

/** The place's sky light from the site data: PVGIS's split, else 20 %, assumed. */
export function skyLightOf(share: number | undefined): SkyLight {
  return share === undefined
    ? { share: SKY_SHARE_ASSUMED, tier: 'assumed' }
    : { share, tier: 'derived' };
}
