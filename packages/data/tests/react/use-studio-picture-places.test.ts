// @vitest-environment happy-dom

import type { SiteDataWire, SkyPictureWire } from '@heliogrid/contracts';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readSiteInPlace, type SiteReaders } from '../../src/react/site-readers';
import { opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { stored } from './studio-document-origin';

/**
 * Each roof keeps one shape and its own place on each picture (RFC "Lines go with the picture"),
 * through the real client: the straight-down pick is saved and the design opens on it again; a
 * roof moved whole on one picture is back where it was on the other; a switch is one Undo step;
 * a reader may look at the other picture and saves nothing.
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
const STRAIGHT: SkyPictureWire = { ...SKY, source: 'google_solar', takenOn: '2025-10-17' };

function withStraightDown(): SiteDataWire {
  return {
    ...scanned(),
    straightDown: { west: -40, south: -40, stepM: 0.5, cols: 160, rows: 160, grey: 'AA==' },
  };
}

async function openedOver(editor = true) {
  stored.sky = SKY;
  stored.straightDown = STRAIGHT;
  return opened(editor, withStraightDown());
}

/** The site readers, with each fit ask kept: the corners each roof was asked at. */
function fitsKept() {
  const asked: { east: number; north: number }[][] = [];
  const readers: SiteReaders = {
    ...readSiteInPlace,
    fits: (ask) => {
      asked.push(
        ask.drawn.flatMap((building) =>
          building.ground.map((roof) => roof.corners[0] ?? { east: NaN, north: NaN }),
        ),
      );
      return readSiteInPlace.fits(ask);
    },
  };
  return { asked, readers };
}

describe('LiDAR’s fit is worked at the straight-down places (C9, N3)', () => {
  it('with the sky picture shown, a roof with its own straight-down place is fitted there', async () => {
    stored.sky = SKY;
    stored.straightDown = STRAIGHT;
    stored.document = {
      ...stored.document,
      shiftBy: { straight_down: { [TRACED.id]: { east: 2, north: 0 } } },
    };
    const { asked, readers } = fitsKept();
    const view = await opened(false, withStraightDown(), readers);
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(asked.length).toBeGreaterThan(0));
    expect(asked.at(-1)?.[0]?.east).toBeCloseTo((TRACED.corners[0]?.east ?? 0) + 2, 6);
  });

  it('the top view asks for no fit, whatever picture shows', async () => {
    stored.sky = SKY;
    stored.straightDown = STRAIGHT;
    const { asked, readers } = fitsKept();
    const view = await opened(true, withStraightDown(), readers);
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => expect(view.result.current.site.straightDown).toBe(true));
    await new Promise((done) => setTimeout(done, 300));
    expect(asked).toHaveLength(0);
  });
});

describe('the picture menu: each row its own picture’s facts (L8, X3)', () => {
  it('with the straight-down picture shown, the sky row keeps the sky picture’s sharpness and source', async () => {
    stored.sky = SKY;
    stored.straightDown = { ...STRAIGHT, metresPerPixel: 0.25 };
    const view = await opened(true, withStraightDown());
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => expect(view.result.current.site.straightDown).toBe(true));
    await new Promise((done) => setTimeout(done, 200));
    expect(view.result.current.skyFacts).toMatchObject({ metresPerPixel: 0.15 });
  });
});

describe('each roof’s place per picture', () => {
  it('the straight-down pick is saved, and the design opens on it again', async () => {
    const view = await openedOver();
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    expect(stored.saves[0]).toMatchObject({ picture: 'sky', linesOf: 'straight_down' });
    view.unmount();
    stored.document = { ...stored.document, picture: 'sky', linesOf: 'straight_down' };
    const again = await openedOver();
    expect(again.result.current.site.straightDown).toBe(true);
  });

  it('a roof moved whole on the straight-down picture is back where it was on the sky picture', async () => {
    // The person's own place: the system leaves it, so the drag alone is measured.
    personsPlace();
    const view = await openedOver();
    act(() => view.result.current.site.showStraightDown(true));
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    act(() => view.result.current.lidar.moves.drag({ east: 1.4, north: 0 }, true));
    const moved = view.result.current.document?.roofs[0]?.corners;
    expect(moved?.[0]?.east).toBeCloseTo((TRACED.corners[0]?.east ?? 0) + 1.4, 6);
    act(() => view.result.current.moves.pickPicture('sky'));
    expect(view.result.current.document?.roofs[0]?.corners).toEqual(TRACED.corners);
    act(() => view.result.current.site.showStraightDown(true));
    expect(view.result.current.document?.roofs[0]?.corners).toEqual(moved);
  });

  it('the straight-down picture zooms in as close as the sharper sky picture', async () => {
    stored.sky = { ...SKY, metresPerPixel: 0.07 };
    stored.straightDown = { ...STRAIGHT, metresPerPixel: 0.25 };
    const view = await opened(true, withStraightDown());
    const sky = view.result.current.picture;
    expect(sky.kind === 'sky' && sky.closestMetresPerPixel).toBeFalsy();
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => {
      const shown = view.result.current.picture;
      expect(shown.kind === 'sky' && shown.metresPerPixel).toBe(0.25);
      expect(shown.kind === 'sky' && shown.closestMetresPerPixel).toBe(0.07);
    });
  });

  it('a switch is one Undo step', async () => {
    const view = await openedOver();
    act(() => view.result.current.site.showStraightDown(true));
    expect(view.result.current.site.straightDown).toBe(true);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.site.straightDown).toBe(false);
  });

  it('a new design opens on the sky picture (L9)', async () => {
    const view = await openedOver();
    expect(view.result.current.document?.linesOf).toBeUndefined();
    expect(view.result.current.site.straightDown).toBe(false);
  });

  it('a reader sees the pick as saved and changes nothing', async () => {
    const view = await openedOver(false);
    const saves = stored.saves.length;
    act(() => view.result.current.site.showStraightDown(true));
    expect(view.result.current.site.straightDown).toBe(false);
    expect(stored.saves).toHaveLength(saves);
  });

  it('LiDAR never changes the picture shown: not on open, tap, move or close (M3)', async () => {
    personsPlace();
    const view = await openedOver();
    const shown = () => view.result.current.document?.linesOf ?? 'sky';
    const before = shown();
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    act(() => view.result.current.lidar.moves.nudge({ east: 1, north: 0 }));
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    expect(shown()).toBe(before);
    expect(view.result.current.site.straightDown).toBe(false);
    expect(stored.saves.every((save) => (save.linesOf ?? 'sky') === before)).toBe(true);
  });
});
