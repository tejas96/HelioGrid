import { describe, expect, it } from 'vitest';
import type { RoadPhoto } from '../../src/studio/road-sides';
import {
  ROAD_VIEW_START,
  type RoadView,
  roadHintShows,
  roadNoteOf,
  roadPhotoShown,
  roadViewAfter,
} from '../../src/studio/road-view';

/** The photos found round a house: none to its north, and the south one the nearest. */
const photo = (id: string): RoadPhoto => ({ id, east: 0, north: 0 });
const FOUND = {
  kind: 'found',
  sides: { north: null, east: photo('vpjk'), south: photo('acHc'), west: photo('SFLz') },
} as const;
const through = (view: RoadView, ...events: Parameters<typeof roadViewAfter>[1][]) =>
  events.reduce(roadViewAfter, view);
const OPEN_FOUND = through(
  ROAD_VIEW_START,
  { kind: 'open', big: false },
  { kind: 'photos', photos: FOUND, first: 'south' },
);

describe('the road view opens, grows and closes', () => {
  it('opens beside the design, finding its photos', () => {
    const view = through(ROAD_VIEW_START, { kind: 'open', big: false });
    expect(view.open).toBe('beside');
    expect(view.photos.kind).toBe('finding');
    expect(roadPhotoShown(view)).toBeNull();
  });

  it('opens big where the design may not stand beside the photo', () => {
    expect(through(ROAD_VIEW_START, { kind: 'open', big: true }).open).toBe('big');
  });

  it('shows the first side’s photo once the photos are found', () => {
    expect(OPEN_FOUND.side).toBe('south');
    expect(roadPhotoShown(OPEN_FOUND)?.id).toBe('acHc');
  });

  it('turns to a side that has a photo, and never to one that has none', () => {
    expect(through(OPEN_FOUND, { kind: 'side', side: 'east' }).side).toBe('east');
    expect(through(OPEN_FOUND, { kind: 'side', side: 'north' })).toBe(OPEN_FOUND);
  });

  it('keeps the side picked when the photos come again', () => {
    const east = through(OPEN_FOUND, { kind: 'side', side: 'east' });
    expect(through(east, { kind: 'photos', photos: FOUND, first: 'south' }).side).toBe('east');
  });

  it('keeps its photos through a close: opening again asks nothing new', () => {
    const again = through(OPEN_FOUND, { kind: 'close' }, { kind: 'open', big: false });
    expect(again.photos).toBe(FOUND);
    expect(again.side).toBe('south');
  });

  it('tries again only after the photos failed', () => {
    const failed = through(ROAD_VIEW_START, {
      kind: 'photos',
      photos: { kind: 'failed' },
      first: null,
    });
    expect(through(failed, { kind: 'retry' }).photos.kind).toBe('finding');
    expect(through(OPEN_FOUND, { kind: 'retry' })).toBe(OPEN_FOUND);
  });
});

describe('line up lives in the big view', () => {
  const big = through(OPEN_FOUND, { kind: 'big' });

  it('opens there, and not beside the design', () => {
    expect(through(big, { kind: 'line_up' }).lining).toBe(true);
    expect(through(OPEN_FOUND, { kind: 'line_up' })).toBe(OPEN_FOUND);
  });

  it('does not open before a photo is found', () => {
    const finding = through(ROAD_VIEW_START, { kind: 'open', big: true });
    expect(through(finding, { kind: 'line_up' })).toBe(finding);
  });

  it('closes on Done, and the first-time note goes with it', () => {
    const done = through(big, { kind: 'line_up' }, { kind: 'line_up_done' });
    expect(done.lining).toBe(false);
    expect(done.noteShut).toBe(true);
  });
});

describe('the way back closes one thing at a time', () => {
  const lining = through(OPEN_FOUND, { kind: 'big' }, { kind: 'line_up' });

  it('the sheet, then the big view, then the road view', () => {
    const one = through(lining, { kind: 'back', besideAllowed: true });
    expect(one.lining).toBe(false);
    expect(one.open).toBe('big');
    const two = through(one, { kind: 'back', besideAllowed: true });
    expect(two.open).toBe('beside');
    expect(through(two, { kind: 'back', besideAllowed: true }).open).toBe('closed');
  });

  it('closes the big view outright where the design may not stand beside it', () => {
    const big = through(ROAD_VIEW_START, { kind: 'open', big: true });
    expect(through(big, { kind: 'back', besideAllowed: false }).open).toBe('closed');
  });

  it('does nothing when the road view is closed', () => {
    expect(through(ROAD_VIEW_START, { kind: 'back', besideAllowed: true })).toBe(ROAD_VIEW_START);
  });
});

describe('the one note the road view says', () => {
  const big = through(OPEN_FOUND, { kind: 'big' });
  const facts = {
    view: big,
    editor: true,
    linedUp: true,
    heightData: true,
    bigOnly: false,
    hasRoof: true,
  };

  it.each([
    ['an editor, not lined up', { linedUp: false }, 'not_lined_up'],
    ['a reader', { editor: false }, 'view_only'],
    ['a reader, not lined up', { editor: false, linedUp: false }, 'view_only'],
    ['a design on its own picture', { bigOnly: true }, 'own_picture'],
    ['a place with no height data', { heightData: false }, 'no_height_data'],
    ['lined up, with height data', {}, null],
    // Before a roof stands nothing is drawn on the photo, so there is nothing to line up.
    ['no roof yet, for an editor', { hasRoof: false, linedUp: false }, null],
    ['no roof yet, for a reader', { hasRoof: false, editor: false }, null],
    ['no roof yet, on its own picture', { hasRoof: false, bigOnly: true }, 'own_picture'],
    ['no roof yet, with no height data', { hasRoof: false, heightData: false }, 'no_height_data'],
  ] as const)('%s', (_name, change, note) => {
    expect(roadNoteOf({ ...facts, ...change })).toBe(note);
  });

  it('says nothing beside the design, while lining up, or once put away', () => {
    expect(roadNoteOf({ ...facts, linedUp: false, view: OPEN_FOUND })).toBeNull();
    const lining = through(big, { kind: 'line_up' });
    expect(roadNoteOf({ ...facts, linedUp: false, view: lining })).toBeNull();
    const shut = through(big, { kind: 'shut_note' });
    expect(roadNoteOf({ ...facts, linedUp: false, view: shut })).toBeNull();
  });
});

describe('the hint beside the design', () => {
  it.each([
    ['shows once the photo is found beside the design', OPEN_FOUND, true],
    [
      'not while the photos are being found',
      through(ROAD_VIEW_START, { kind: 'open', big: false }),
      false,
    ],
    ['not once put away', through(OPEN_FOUND, { kind: 'shut_hint' }), false],
    ['not in the big view', through(OPEN_FOUND, { kind: 'big' }), false],
    ['not closed', through(OPEN_FOUND, { kind: 'close' }), false],
  ] as const)('%s', (_name, view, shows) => {
    expect(roadHintShows(view)).toBe(shows);
  });

  it('stays put away when the road view opens again', () => {
    const shut = through(
      OPEN_FOUND,
      { kind: 'shut_hint' },
      { kind: 'close' },
      { kind: 'open', big: false },
    );
    expect(roadHintShows(shut)).toBe(false);
  });
});
