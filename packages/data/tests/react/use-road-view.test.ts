// @vitest-environment happy-dom

import type { SkyPictureWire } from '@heliogrid/contracts';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { opened, scanned } from './lidar-origin';
import { stored } from './studio-document-origin';
import { origin, SANGLI } from './studio-origin';

/**
 * The road view through the real client (`T-M05-002`, part i): the screen tells what the map
 * provider's viewer found; the hook picks the photo for each side, holds the line-up live under a
 * drag and saves it once, with the design, as `site.roadLineUp`.
 */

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

/** The studio on the provider's own sky picture, with one roof drawn (0–10 m east, 0–8 m north). */
async function onSky(editor = true) {
  stored.sky = SKY;
  // The road view needs the site's place: the provider is asked in the globe's own degrees.
  origin.site = { ...origin.site, pin: SANGLI.pin };
  const view = await opened(editor, scanned());
  await waitFor(() => expect(view.result.current.picture.kind).toBe('sky'), settled);
  await waitFor(() => expect(view.result.current.road.offered).toBe(true), settled);
  return view;
}
type Studio = Awaited<ReturnType<typeof onSky>>;
const road = (view: Studio) => view.result.current.road;
/** A photo the provider holds at a spot of the site's ground. */
const photoAt = (view: Studio, id: string, east: number, north: number) => ({
  id,
  ...road(view).toCoordinate({ east, north }),
});

/** The road view open big, with a photo on the north street found. */
async function bigWithPhoto(editor = true) {
  const view = await onSky(editor);
  act(() => road(view).moves.toggle());
  act(() => road(view).moves.found([photoAt(view, 'north-street', 5, 30)]));
  act(() => road(view).moves.big());
  return view;
}

describe('the road view opens beside the design, in the top view', () => {
  it('opens and closes by its tool, and focus mode follows', async () => {
    const view = await onSky();
    expect(view.result.current.focus(false).road).toBe('shown');
    act(() => road(view).moves.toggle());
    expect(road(view).view.open).toBe('beside');
    // A phone gives the photo the foot alone.
    expect(view.result.current.focus(true).pencil).toBe('hidden');
    expect(view.result.current.focus(false).pencil).toBe('shown');
    act(() => road(view).moves.toggle());
    expect(road(view).view.open).toBe('closed');
  });

  it('asks the provider 25 m out from the roof’s middle, each way', async () => {
    const view = await onSky();
    // Closed, it reads nothing of the roofs: a roof dragged draws nothing of it again.
    expect(road(view).asks).toBeNull();
    act(() => road(view).moves.toggle());
    const asks = road(view).asks;
    expect(asks).not.toBeNull();
    const north = road(view).toGround(asks?.north ?? { latitude: 0, longitude: 0 });
    expect(north.east).toBeCloseTo(5, 3);
    expect(north.north).toBeCloseTo(29, 3);
  });

  it('closes when the view leaves the top view', async () => {
    const view = await onSky();
    act(() => road(view).moves.toggle());
    act(() => view.result.current.moves.see('3d'));
    await waitFor(() => expect(road(view).view.open).toBe('closed'));
  });
});

describe('the photo for each side', () => {
  it('is the provider’s photo that stands on that side and sees the roof', async () => {
    const view = await onSky();
    act(() => road(view).moves.toggle());
    act(() =>
      road(view).moves.found([photoAt(view, 'north', 5, 30), photoAt(view, 'east', 40, 4)]),
    );
    const { photos } = road(view).view;
    expect(photos.kind).toBe('found');
    expect(photos.kind === 'found' ? photos.sides.north?.id : null).toBe('north');
    expect(photos.kind === 'found' ? photos.sides.east?.id : null).toBe('east');
    expect(photos.kind === 'found' ? photos.sides.south : 0).toBeNull();
    // It opens on the nearest: the north street's.
    expect(road(view).photo?.id).toBe('north');
    act(() => road(view).moves.side('east'));
    expect(road(view).photo?.id).toBe('east');
  });

  it('is not a photo whose lens looks at a wall: the scan stands between it and the roof', async () => {
    const view = await onSky();
    act(() => road(view).moves.toggle());
    // Three metres from the 9 m block the scan holds, on its far side from the roof.
    act(() => road(view).moves.found([photoAt(view, 'behind', 16, 6)]));
    expect(road(view).view.photos.kind).toBe('none');
  });

  it('is none when the provider holds none here, and the search can be tried again after it failed', async () => {
    const view = await onSky();
    act(() => road(view).moves.toggle());
    act(() => road(view).moves.found([]));
    expect(road(view).view.photos.kind).toBe('none');
    act(() => road(view).moves.failed());
    expect(road(view).view.photos.kind).toBe('failed');
    act(() => road(view).moves.retry());
    expect(road(view).view.photos.kind).toBe('finding');
  });

  it('follows the person who walks to another photo, until a side is picked again', async () => {
    const view = await onSky();
    act(() => road(view).moves.toggle());
    act(() => road(view).moves.found([photoAt(view, 'north', 5, 30)]));
    act(() => road(view).moves.walked(photoAt(view, 'next', 15, 30)));
    expect(road(view).photo?.id).toBe('next');
    act(() => road(view).moves.side('north'));
    expect(road(view).photo?.id).toBe('north');
  });
});

describe('line up, once per house', () => {
  it('says the design is not on the roof yet, until the house is lined up', async () => {
    const view = await bigWithPhoto();
    expect(road(view).note).toBe('not_lined_up');
    act(() => road(view).moves.lineUp());
    expect(road(view).view.lining).toBe(true);
    expect(road(view).note).toBeNull();
  });

  it('a drag shows while the hand moves and saves once on release; one Undo takes it back', async () => {
    const view = await bigWithPhoto();
    act(() => road(view).moves.lineUp());
    const before = stored.saves.length;
    act(() => road(view).moves.drag({ east: 0.4, north: 1, lift: 0 }, false));
    expect(road(view).lineUp).toEqual({ east: 0.4, north: 1, lift: 0 });
    expect(road(view).linedUp).toBe(false);
    act(() => road(view).moves.drag({ east: 0.5, north: 1.2, lift: 0 }, true));
    await waitFor(() => expect(stored.saves).toHaveLength(before + 1));
    expect(stored.saves.at(-1)?.site?.roadLineUp).toEqual({ east: 0.5, north: 1.2, lift: 0 });
    expect(road(view).linedUp).toBe(true);
    expect(road(view).movedM).toBeCloseTo(1.3, 6);
    act(() => road(view).moves.done());
    expect(road(view).note).toBeNull();
    act(() => view.result.current.moves.undo());
    expect(road(view).linedUp).toBe(false);
  });

  it('arrow keys pressed close together are one Undo step', async () => {
    const view = await bigWithPhoto();
    act(() => road(view).moves.lineUp());
    // Looking north: right on the photo is east.
    act(() => road(view).moves.key(1, 0, 0, 1));
    act(() => road(view).moves.key(1, 0, 0, 1));
    act(() => road(view).moves.key(0, 1, 0, 1));
    expect(road(view).lineUp).toEqual({ east: 0.2, north: 0, lift: 0.1 });
    act(() => view.result.current.moves.undo());
    expect(road(view).linedUp).toBe(false);
  });

  it('each arrow of the sheet is its own Undo step, and Back to automatic takes the line-up away', async () => {
    const view = await bigWithPhoto();
    act(() => road(view).moves.lineUp());
    act(() => road(view).moves.nudge(1, 0, 0));
    act(() => road(view).moves.nudge(1, 0, 0));
    expect(road(view).lineUp.east).toBe(0.2);
    act(() => view.result.current.moves.undo());
    expect(road(view).lineUp.east).toBe(0.1);
    act(() => road(view).moves.reset());
    expect(road(view).linedUp).toBe(false);
  });

  it('is not a reader’s: the sheet never opens, and the note says who lines it up', async () => {
    const view = await bigWithPhoto(false);
    expect(road(view).note).toBe('view_only');
    act(() => road(view).moves.lineUp());
    expect(road(view).view.lining).toBe(false);
    // Nothing opened, so nothing was put away either.
    expect(road(view).note).toBe('view_only');
    const before = stored.saves.length;
    act(() => road(view).moves.drag({ east: 1, north: 1, lift: 0 }, true));
    expect(stored.saves).toHaveLength(before);
  });
});

describe('the way back', () => {
  it('closes the sheet, then the big view, then the road view', async () => {
    const view = await bigWithPhoto();
    act(() => road(view).moves.lineUp());
    act(() => view.result.current.moves.back());
    expect(road(view).view.lining).toBe(false);
    expect(road(view).view.open).toBe('big');
    act(() => view.result.current.moves.back());
    expect(road(view).view.open).toBe('beside');
    act(() => view.result.current.moves.back());
    expect(road(view).view.open).toBe('closed');
  });
});
