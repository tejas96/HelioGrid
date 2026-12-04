import { describe, expect, it } from 'vitest';
import {
  ROAD_VIEW_START,
  type RoadPhoto,
  type RoadView,
  roadAskPoints,
  roadFirstSide,
  roadNoteOf,
  roadPhotoShown,
  roadPhotosBySide,
  roadSideOf,
  roadViewAfter,
} from '../../src/studio/road-view';

const HOUSE = { east: 0, north: 0 };
const RADIANS = Math.PI / 180;
/** A photo `m` metres from the house at a bearing, clockwise from north. */
const at = (id: string, bearing: number, m: number): RoadPhoto => ({
  id,
  east: Math.sin(bearing * RADIANS) * m,
  north: Math.cos(bearing * RADIANS) * m,
});

describe('the side of the house a photo stands on (T-M05-002, part i)', () => {
  it.each([
    [0, 'north'],
    [44, 'north'],
    [46, 'east'],
    [134, 'east'],
    [136, 'south'],
    [224, 'south'],
    [226, 'west'],
    [314, 'west'],
    [316, 'north'],
    [359, 'north'],
  ] as const)('a photo at %i° is on the %s side', (bearing, side) => {
    expect(roadSideOf(HOUSE, at('p', bearing, 20))).toBe(side);
  });
});

describe('where the provider is asked', () => {
  it('is 25 m out from the house, each way', () => {
    const asks = roadAskPoints({ east: 3, north: -7 });
    expect(asks.north).toEqual({ east: 3, north: 18 });
    expect(asks.east).toEqual({ east: 28, north: -7 });
    expect(asks.south).toEqual({ east: 3, north: -32 });
    expect(asks.west).toEqual({ east: -22, north: -7 });
  });
});

/**
 * The photos the map provider really holds round two houses (asked on 2026-12-03), by bearing and
 * metres from the house. Austin, Texas: none to the north. Sangli: photos on every side — and
 * only the north street's see the house, which the bearing alone cannot tell.
 */
const AUSTIN = [
  at('okz0', 56, 54.7),
  at('XcPV', 74, 36.2),
  at('5C9U', 87, 29.7),
  at('vpjk', 105, 25.7),
  at('dCiT', 156, 23.8),
  at('YAaA', 178, 17),
  at('acHc', 214, 14.6),
  at('SFLz', 248, 18.4),
  at('GAvx', 266, 25.9),
  at('OWt0', 275, 34.7),
];
const SANGLI = [
  at('zhPb', 23, 21.5),
  at('5N-1', 356, 21.6),
  at('tp4R', 67, 39.1),
  at('e1DT', 177, 29.6),
  at('znk5', 257, 31),
];

describe('the photo for each side', () => {
  it('is the nearest on that side: Austin has east, south and west, and none to the north', () => {
    const sides = roadPhotosBySide(HOUSE, AUSTIN, () => true);
    expect(sides.north).toBeNull();
    expect(sides.east?.id).toBe('vpjk');
    expect(sides.south?.id).toBe('acHc');
    expect(sides.west?.id).toBe('SFLz');
  });

  it('is told by where the photo stands, never by which ask found it', () => {
    // The ask to the north of the Austin house answered with a photo to its west.
    const sides = roadPhotosBySide(HOUSE, [at('SFLz', 248, 18.4)], () => true);
    expect(sides.north).toBeNull();
    expect(sides.west?.id).toBe('SFLz');
  });

  it('leaves a side off when its photos do not see the house', () => {
    const northStreet = new Set(['zhPb', '5N-1']);
    const sides = roadPhotosBySide(HOUSE, SANGLI, (photo) => northStreet.has(photo.id));
    expect(sides.north?.id).toBe('zhPb');
    expect(sides.east).toBeNull();
    expect(sides.south).toBeNull();
    expect(sides.west).toBeNull();
  });

  it('takes the next nearest when the nearest does not see the house', () => {
    const sides = roadPhotosBySide(
      HOUSE,
      [at('near', 10, 15), at('far', 350, 30)],
      (photo) => photo.id === 'far',
    );
    expect(sides.north?.id).toBe('far');
  });

  it.each([
    [59.9, 'p'],
    [60.1, undefined],
  ] as const)('reaches 60 m: a photo at %f m gives %s', (m, id) => {
    expect(roadPhotosBySide(HOUSE, [at('p', 0, m)], () => true).north?.id).toBe(id);
  });

  it('asks about a photo once, however many asks found it', () => {
    let asked = 0;
    roadPhotosBySide(HOUSE, [at('p', 0, 20), at('p', 0, 20), at('p', 0, 20)], () => {
      asked += 1;
      return false;
    });
    expect(asked).toBe(1);
  });
});

describe('the side the road view opens on', () => {
  it('is the one whose photo stands nearest', () => {
    const sides = roadPhotosBySide(HOUSE, AUSTIN, () => true);
    expect(roadFirstSide(HOUSE, sides)).toBe('south');
  });

  it('is none with no photo', () => {
    expect(roadFirstSide(HOUSE, { north: null, east: null, south: null, west: null })).toBeNull();
  });
});

const FOUND = {
  kind: 'found',
  sides: roadPhotosBySide(HOUSE, AUSTIN, () => true),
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
  const facts = { view: big, editor: true, linedUp: true, heightData: true, bigOnly: false };

  it.each([
    ['an editor, not lined up', { linedUp: false }, 'not_lined_up'],
    ['a reader', { editor: false }, 'view_only'],
    ['a reader, not lined up', { editor: false, linedUp: false }, 'view_only'],
    ['a design on its own picture', { bigOnly: true }, 'own_picture'],
    ['a place with no height data', { heightData: false }, 'no_height_data'],
    ['lined up, with height data', {}, null],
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
