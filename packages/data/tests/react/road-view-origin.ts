import type { SkyPictureWire } from '@heliogrid/contracts';
import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { opened, scanned } from './lidar-origin';
import { stored } from './studio-document-origin';
import { origin, SANGLI } from './studio-origin';

/** The road view's tests open the studio here (`use-road-view*.test.ts`). */

const PIECE = { image: 'data:image/png;base64,AA==', west: -40, south: -40, east: 40, north: 40 };
const SKY: SkyPictureWire = {
  kind: 'picture',
  source: 'google',
  credit: 'Imagery ©2025 Google',
  metresPerPixel: 0.15,
  takenOn: null,
  pieces: [PIECE],
};
const settled = { timeout: 5_000 };

/**
 * The studio on the provider's own sky picture, with one roof drawn (0–10 m east, 0–8 m north) —
 * or, with `roofless`, none yet.
 */
export async function onSky(editor = true, roofless = false) {
  stored.sky = SKY;
  // The road view needs the site's place: the provider is asked in the globe's own degrees.
  origin.site = { ...origin.site, pin: SANGLI.pin };
  const view = roofless
    ? await opened(editor, scanned(), undefined, null)
    : await opened(editor, scanned());
  await waitFor(() => expect(view.result.current.picture.kind).toBe('sky'), settled);
  await waitFor(() => expect(view.result.current.road.offered).toBe(true), settled);
  return view;
}
export type Studio = Awaited<ReturnType<typeof onSky>>;
export const road = (view: Studio) => view.result.current.road;
/** A photo the provider holds at a spot of the site's ground. */
export const photoAt = (view: Studio, id: string, east: number, north: number) => ({
  id,
  ...road(view).toCoordinate({ east, north }),
});

/** The road view open big, with a photo on the north street found. */
export async function bigWithPhoto(editor = true) {
  const view = await onSky(editor);
  act(() => road(view).moves.toggle());
  act(() => road(view).moves.found([photoAt(view, 'north-street', 5, 30)]));
  act(() => road(view).moves.big());
  return view;
}
