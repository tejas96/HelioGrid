// @vitest-environment happy-dom

import type { SiteDataWire, SkyPictureWire } from '@heliogrid/contracts';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readSiteInPlace, type SiteReaders } from '../../src/react/site-readers';
import { opened, scanned } from './lidar-origin';
import { stored } from './studio-document-origin';

/**
 * Line up the picture through the real client (RFC "Line up the true-position picture in 2D"):
 * the straight-down picture moves by the person's line-up, else the studio's own, else none; a
 * drag in 2D shows live and saves once on release; arrow keys pressed close together are one Undo
 * step; the sky picture stays read while the straight-down one shows; the first roof drawn on the
 * moved photo keeps the sky picture.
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
const AUTOMATIC = { east: -0.3, north: 2.4, lift: 0 };

/** The site's data with Google's straight-down picture in it, grey, for the line-up to read. */
function withStraightDown(): SiteDataWire {
  return {
    ...scanned(),
    straightDown: { west: -40, south: -40, stepM: 0.5, cols: 160, rows: 160, grey: 'AA==' },
  };
}

/** The studio's own line-up as the worker answers it: found, or none it is sure of. */
const reading = (found: typeof AUTOMATIC | null): SiteReaders => ({
  ...readSiteInPlace,
  lineUp: async () => found,
});

async function onStraightDown(found: typeof AUTOMATIC | null = AUTOMATIC) {
  stored.sky = SKY;
  stored.straightDown = STRAIGHT;
  const view = await opened(true, withStraightDown(), reading(found));
  act(() => view.result.current.site.showStraightDown(true));
  await waitFor(() => expect(view.result.current.lineUp.status).not.toBeNull());
  await waitFor(() => expect(view.result.current.lineUp.status).not.toBe('pending'));
  return view;
}

describe('the straight-down picture, lined up in 2D', () => {
  it('moves by the studio’s own line-up, and the chip says automatic', async () => {
    const view = await onStraightDown();
    expect(view.result.current.lineUp.status).toBe('automatic');
    expect(view.result.current.lineUp.shift).toEqual({ east: -0.3, north: 2.4 });
    expect(view.result.current.lineUp.note).toBe('lined_up');
  });

  it('moves by the person’s line-up before the studio’s', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.nudge({ east: 1, north: 0 }));
    expect(view.result.current.lineUp.status).toBe('by_hand');
    expect(view.result.current.lineUp.shift?.east).toBeCloseTo(-0.2, 9);
  });

  it('with none found it lies at its own place, and says it is not lined up', async () => {
    const view = await onStraightDown(null);
    expect(view.result.current.lineUp.status).toBe('not_lined_up');
    expect(view.result.current.lineUp.shift).toEqual({ east: 0, north: 0 });
    expect(view.result.current.lineUp.note).toBe('not_lined_up');
  });

  it('the sky picture lies where it was: no move on it', async () => {
    stored.sky = SKY;
    const view = await opened(true, withStraightDown(), reading(AUTOMATIC));
    await waitFor(() => expect(view.result.current.site.automatic).toEqual(AUTOMATIC));
    expect(view.result.current.lineUp.status).toBeNull();
    expect(view.result.current.lineUp.shift).toBeNull();
  });

  it('a drag shows while the hand moves and saves once on release; one Undo takes it back', async () => {
    const view = await onStraightDown();
    // Picking the straight-down picture saved the sky picture as the design's choice.
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.drag({ east: 1, north: 4 }, false));
    act(() => view.result.current.lineUp.moves.drag({ east: 1.5, north: 4.04 }, false));
    expect(view.result.current.lineUp.shift).toEqual({ east: 1.5, north: 4 });
    expect(stored.saves).toHaveLength(1);
    act(() => view.result.current.lineUp.moves.drag({ east: 1.5, north: 4.04 }, true));
    await waitFor(() => expect(stored.saves).toHaveLength(2));
    expect(stored.saves[1]?.site?.lineUp).toEqual({ east: 1.5, north: 4, lift: 0 });
    act(() => view.result.current.moves.undo());
    expect(view.result.current.lineUp.status).toBe('automatic');
  });

  it('ten arrow keys pressed close together are one Undo step; Shift moves a metre', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    for (let i = 0; i < 10; i += 1) {
      act(() => view.result.current.lineUp.moves.key({ east: 0, north: -1 }, 1));
    }
    act(() => view.result.current.lineUp.moves.key({ east: 0, north: -1 }, 10));
    expect(view.result.current.lineUp.shown.north).toBeCloseTo(0.4, 9);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.lineUp.status).toBe('automatic');
  });

  it('a key after a drag is its own Undo step: the drag is never lost', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.key({ east: 0, north: -1 }, 1));
    act(() => view.result.current.lineUp.moves.drag({ east: 1, north: 4 }, true));
    act(() => view.result.current.lineUp.moves.key({ east: 0, north: -1 }, 1));
    expect(view.result.current.lineUp.shown.north).toBeCloseTo(3.9, 9);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.lineUp.shown).toMatchObject({ east: 1, north: 4 });
  });

  it('Match a corner moves the photo so the two taps meet, onto the drawn corner near the second', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(true));
    act(() => view.result.current.lineUp.moves.tapAt({ east: 7, north: 6 }, 1));
    // The roof's corner at 10, 8 is within a metre of the second tap.
    act(() => view.result.current.lineUp.moves.tapAt({ east: 10.4, north: 8.3 }, 1));
    await waitFor(() => expect(stored.saves.at(-1)?.site?.lineUp).toBeDefined());
    expect(stored.saves.at(-1)?.site?.lineUp).toEqual({ east: 2.7, north: 4.4, lift: 0 });
    expect(view.result.current.lineUp.line).toBe('matched');
  });

  it('Esc puts back Match a corner’s step, then closes the sheet; what moved stays', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.nudge({ east: 1, north: 0 }));
    act(() => view.result.current.lineUp.moves.match());
    act(() => {
      view.result.current.moves.back();
    });
    expect(view.result.current.lineUp.sheet).toMatchObject({ open: true, match: null });
    act(() => {
      view.result.current.moves.back();
    });
    expect(view.result.current.lineUp.sheet.open).toBe(false);
    expect(view.result.current.lineUp.status).toBe('by_hand');
  });

  it('the sky picture is asked once: switching back to it asks nothing again', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.site.showStraightDown(false));
    act(() => view.result.current.site.showStraightDown(true));
    expect([...stored.skyAsks].sort()).toEqual(['sky', 'straight_down']);
  });

  it('a reader sees the word and no Adjust', async () => {
    stored.sky = SKY;
    stored.straightDown = STRAIGHT;
    const view = await opened(false, withStraightDown(), reading(AUTOMATIC));
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => expect(view.result.current.lineUp.status).toBe('automatic'));
    expect(view.result.current.lineUp.canAdjust).toBe(false);
    expect(view.result.current.lineUp.note).toBe('view_only');
  });
});

describe('finishing the line-up: Back or Stay (RFC "Finish the line-up")', () => {
  const cornersOf = (view: Awaited<ReturnType<typeof onStraightDown>>) =>
    view.result.current.document?.roofs.map((roof) => roof.corners);

  it('Done asks to go back to the sky picture; Back shows it, the lines where they were', async () => {
    const view = await onStraightDown();
    const lines = cornersOf(view);
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.nudge({ east: 1, north: 0 }));
    act(() => view.result.current.lineUp.moves.done());
    expect(view.result.current.lineUp.finish).toBe('sky');
    const saves = stored.saves.length;
    act(() => view.result.current.lineUp.moves.finishBack());
    expect(view.result.current.site.straightDown).toBe(false);
    expect(view.result.current.lineUp.finish).toBeNull();
    expect(cornersOf(view)).toEqual(lines);
    // Back to the sky picture is a view of this opening: nothing is saved for it.
    expect(stored.saves).toHaveLength(saves);
  });

  it('Stay keeps the straight-down picture and ends the question', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.done());
    act(() => view.result.current.lineUp.moves.finishStay());
    expect(view.result.current.site.straightDown).toBe(true);
    expect(view.result.current.lineUp.finish).toBeNull();
  });

  it('from No picture, Back puts No picture back as one Undo step', async () => {
    stored.document = { ...stored.document, picture: 'none' };
    const view = await onStraightDown();
    await waitFor(() => expect(view.result.current.document?.picture).toBe('sky'));
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.done());
    expect(view.result.current.lineUp.finish).toBe('none');
    act(() => view.result.current.lineUp.moves.finishBack());
    expect(view.result.current.document?.picture).toBe('none');
    expect(view.result.current.site.straightDown).toBe(false);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.document?.picture).toBe('sky');
  });

  it('× closes the sheet with no question', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.close());
    expect(view.result.current.lineUp.finish).toBeNull();
  });

  it('other work on the design ends the question: Stay', async () => {
    const view = await onStraightDown();
    act(() => view.result.current.lineUp.moves.open(false));
    act(() => view.result.current.lineUp.moves.nudge({ east: 1, north: 0 }));
    act(() => view.result.current.lineUp.moves.done());
    act(() => view.result.current.moves.undo());
    await waitFor(() => expect(view.result.current.lineUp.finish).toBeNull());
    expect(view.result.current.site.straightDown).toBe(true);
  });

  it('Line up from the Picture menu shows the straight-down picture and opens the sheet', async () => {
    stored.sky = SKY;
    stored.straightDown = STRAIGHT;
    const view = await opened(true, withStraightDown(), reading(AUTOMATIC));
    expect(view.result.current.lineUp.canLineUp).toBe(true);
    act(() => view.result.current.lineUp.moves.lineUp());
    await waitFor(() => expect(view.result.current.lineUp.sheet.open).toBe(true));
    expect(view.result.current.site.straightDown).toBe(true);
  });

  it('Line up, then the sky picture before the photo shows: the sheet never opens by itself', async () => {
    stored.sky = SKY;
    stored.straightDown = STRAIGHT;
    const view = await opened(true, withStraightDown(), reading(AUTOMATIC));
    act(() => {
      view.result.current.lineUp.moves.lineUp();
      view.result.current.site.showStraightDown(false);
    });
    act(() => view.result.current.site.showStraightDown(true));
    await waitFor(() => expect(view.result.current.lineUp.status).toBe('automatic'));
    expect(view.result.current.lineUp.sheet.open).toBe(false);
  });

  it('the tag shows only while it needs the person', async () => {
    const lined = await onStraightDown();
    expect(lined.result.current.lineUp.tagShown).toBe(false);
    const off = await onStraightDown(null);
    expect(off.result.current.lineUp.tagShown).toBe(true);
  });

  it('a reader cannot line up from the menu', async () => {
    stored.sky = SKY;
    const view = await opened(false, withStraightDown(), reading(AUTOMATIC));
    expect(view.result.current.lineUp.canLineUp).toBe(false);
  });
});
