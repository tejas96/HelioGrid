import type { FocusFacts } from './focus-parts';

/**
 * The one time strip and the tools (board frames 2, 13 and 15): where it stands alone at the foot,
 * and where its Sun tool shows.
 */

type StripFacts = Pick<FocusFacts, 'sunOpen' | 'sunHeld' | 'phone' | 'view'>;

/**
 * The time strip open on a phone has the foot alone (the owner's rule for the foot): what a person
 * opens there stands across the whole width with its own ×, and the foot's other controls step
 * aside until it closes.
 */
export const stripAlone = (facts: StripFacts) =>
  facts.sunOpen && facts.phone && facts.view !== 'top';

/**
 * The Sun tool opens and closes the time strip. It lives in 3D: with the 2D/3D switch, where on a
 * phone the open strip's own × stands in for it; and in LiDAR's column, unless LiDAR holds the
 * strip open.
 */
export function sunToolShown(facts: StripFacts, withSwitch: boolean, inLidar: boolean): boolean {
  if (inLidar) return !facts.sunHeld;
  return withSwitch && !stripAlone(facts);
}
