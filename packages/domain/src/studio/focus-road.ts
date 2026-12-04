import type { FocusFacts, FocusParts } from './focus-parts';
import { stripAlone } from './focus-strip';

/**
 * The road view and the studio's parts (`T-M05-002`, part i; board frames 1 to 3): where its tool
 * shows, and what steps aside for the street photo.
 */

type RoadFacts = Pick<FocusFacts, 'road' | 'phone' | 'view' | 'hasRoof' | 'sunOpen' | 'sunHeld'>;

/**
 * The street photo beside the design, on a phone: it has the foot alone (the owner's rule for the
 * foot) — across the whole width, with its own × — and the foot's other controls step aside until
 * it closes. A desktop has the room: its tools stay.
 */
export const roadBesideAlone = (facts: Pick<RoadFacts, 'road' | 'phone' | 'view'>) =>
  facts.road === 'beside' && facts.phone && facts.view === 'top';

/**
 * The Road view tool is the last of the foot's row, in the top view, once a roof stands: it opens
 * and closes the street photo. It is a way to look at the design, as LiDAR is, so it shows where
 * LiDAR's button shows and steps aside with it; and it gives way to the street photo's own × on a
 * phone and in the big view.
 */
export function roadToolShown(facts: RoadFacts, lidar: FocusParts['lidar']): boolean {
  if (facts.road === null || facts.view !== 'top' || !facts.hasRoof) return false;
  // On a phone and in the big view the foot's tools are set aside, LiDAR's button with them.
  return lidar === 'shown';
}

/**
 * The street photo big (board frame 3): it brings its own head — ×, the sides, Line up — and its
 * own notes, so every part of the studio's steps aside: the steps and the picture, the tools, Zoom,
 * the compass, the marks on the roofs and the bar. The save mark alone comes back when saving needs
 * the person (`focusOf`).
 */
export const ROAD_BIG: Partial<FocusParts> = {
  stepSwitcher: 'hidden',
  pictureChip: 'hidden',
  pencil: 'hidden',
  roofs: 'hidden',
  magnet: 'hidden',
  undo: 'hidden',
  redo: 'hidden',
  wipe: 'hidden',
  layers: 'hidden',
  zoom: 'hidden',
  compass: 'hidden',
  otherHandles: 'hidden',
  lengthLabels: 'hidden',
  bottomBar: 'hidden',
  lidar: 'hidden',
};

/**
 * The street photo big's own sun (board frame 11): its Sun tool opens the studio's one time strip,
 * and the day's path and the sun stand on the photo. On a phone the strip has the foot alone: the
 * tool and the small design step aside, and the strip's × closes it; a desktop has the room.
 */
export function roadSunParts(facts: RoadFacts): Pick<FocusParts, 'roadSun' | 'roadDesign'> {
  if (facts.road !== 'big' || !facts.hasRoof) return { roadSun: 'hidden', roadDesign: 'hidden' };
  if (stripAlone(facts)) return { roadSun: 'hidden', roadDesign: 'hidden' };
  return { roadSun: facts.sunOpen ? 'on' : 'shown', roadDesign: 'shown' };
}
