import type { FocusJob } from './focus-job';
import type { FocusParts } from './focus-parts';

/** What steps aside for a part that opens from the foot (`focus.ts`). */

/**
 * Roofs, the material picker and a roof's sheet open from the foot on every screen, in the bar's
 * place: the bar steps aside. On a phone the sheet spans the foot, and the tools step aside too
 * (board 6.1); on a desktop it stands between the tool columns, and they stay.
 */
export const ROOFS_ON_PHONE: Partial<FocusParts> = {
  lidar: 'hidden',
  magnet: 'hidden',
  wipe: 'hidden',
  pencil: 'hidden',
  roofs: 'hidden',
  undo: 'hidden',
  redo: 'hidden',
  layers: 'hidden',
  zoom: 'hidden',
  bottomBar: 'hidden',
};

const ROOFS_ON_DESKTOP: Partial<FocusParts> = { bottomBar: 'hidden' };

/** The jobs that open from the foot. */
const AT_THE_FOOT: readonly FocusJob[] = ['roofs', 'sheet'];

/** What a job that opens at the foot takes from the other parts. */
export function atTheFoot(job: FocusJob, phone: boolean): Partial<FocusParts> {
  if (AT_THE_FOOT.includes(job)) return phone ? ROOFS_ON_PHONE : ROOFS_ON_DESKTOP;
  // A menu opens at the foot only on a phone; beside its button nothing else moves.
  return job === 'menu' && phone ? ROOFS_ON_PHONE : {};
}
