import type { FocusFacts } from './focus-parts';
import type { RoadView } from './road-view';
import type { StudioView } from './views';

/**
 * The one time strip and the tools (board frames 2, 13 and 15): where it stands alone at the foot,
 * and where its Sun tool shows.
 */

type StripFacts = Pick<FocusFacts, 'sunOpen' | 'sunHeld' | 'phone' | 'view' | 'road'>;

/**
 * The time strip open on a phone has the foot alone (the owner's rule for the foot): what a person
 * opens there stands across the whole width with its own ×, and the foot's other controls step
 * aside until it closes. It opens in 3D, and over the street photo big (board frame 11).
 */
export const stripAlone = (facts: StripFacts) =>
  facts.sunOpen && facts.phone && (facts.view !== 'top' || facts.road === 'big');

/**
 * The Sun tool opens and closes the time strip. It lives in 3D: with the 2D/3D switch, where on a
 * phone the open strip's own × stands in for it; and in LiDAR's column, unless LiDAR holds the
 * strip open.
 */
export function sunToolShown(facts: StripFacts, withSwitch: boolean, inLidar: boolean): boolean {
  if (inLidar) return !facts.sunHeld;
  return withSwitch && !stripAlone(facts);
}

/**
 * Where the time strip has a sun to show: the 3D view and LiDAR, and the street photo big (board
 * frame 11). Under the street photo's line-up sheet, beside the design or with the road view closed
 * in the top view, it closes.
 */
export function stripHasPlace(view: StudioView, road: Pick<RoadView, 'open' | 'lining'>): boolean {
  return view !== 'top' || (road.open === 'big' && !road.lining);
}
