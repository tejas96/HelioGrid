import type { SiteLineUp } from '@heliogrid/domain';
import {
  ownBuildingsOf,
  roofCutsOf,
  SHADE_MARCH,
  type SiteGrids,
  shadeHighestOf,
  siteShadeFieldOf,
} from '@heliogrid/domain/studio-kernel';
import type { DrawnCuts, SceneShadeField } from './site-layer';

/**
 * The site's shade field for the 3D scene (`T-M05-002`, part g, I4): the shade model's own map
 * where the person lined it up, cut under the roofs they drew by the model's one rule
 * (`site-sun-blockers.ts`) — those roofs cast their own shadows from the model, caught on the
 * ground of the scan's building each stands on. `null` until the site's grids come, or where they
 * hold no height.
 */
export function sceneShadeFieldOf(
  grids: SiteGrids | null,
  drawn: DrawnCuts,
  lineUp: SiteLineUp,
): SceneShadeField | null {
  if (grids === null) return null;
  const field = siteShadeFieldOf({
    areas: grids.areas,
    lineUp,
    cuts: [...roofCutsOf(drawn.roofs, drawn.levels), ...(drawn.extra ?? [])],
    own: ownBuildingsOf(grids, drawn.roofs, lineUp),
  });
  if (field === null) return null;
  const { startM, cellShare, stretchReads, reachM, overM, sunHalfRad } = SHADE_MARCH;
  const strideM = field.stepM * cellShare;
  const highest = shadeHighestOf(field);
  return { field, highest, startM, strideM, stretchReads, reachM, overM, sunHalfRad };
}
