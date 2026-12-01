import {
  type FootHolder,
  footHolderOf,
  type StudioScreen,
  studioOpenOf,
} from '@heliogrid/data/react';
import type { RefObject } from 'react';

/** What is open over the studio, as the one list reads it (`studioOnTop`). */
export function studioOpenNow(studio: StudioScreen) {
  return studioOpenOf({ ...studio, sheetOpen: studio.roofSheet !== null });
}

/** Which part holds the foot, where the camera's room ends: the one list's highest foot holder. */
export function footHolderNow(studio: StudioScreen): FootHolder {
  return footHolderOf(studioOpenNow(studio));
}

/**
 * A roof's sheet with its roof to frame asks the camera to fly to it. Roofs and the picker only
 * move the view's middle up by their measured room: the person's own view is kept.
 */
export function panelFrames(holder: FootHolder, studio: StudioScreen): boolean {
  return holder === 'sheet' && studio.sheetFrame !== null;
}

/** The foot's measure handed to the part that holds it, and `null` to the others. */
export function footRefsOf(holder: FootHolder, foot: RefObject<HTMLDivElement | null>) {
  const of = (part: typeof holder) => (holder === part ? foot : null);
  return {
    sheet: of('sheet'),
    roofs: of('roofs'),
    sun: of('sun'),
    bar: of('bar'),
    move: of('move'),
    lineup: of('lineup'),
    lidar: of('lidar'),
  };
}
