import { describe, expect, it } from 'vitest';
import type { StudioDocument } from '../../src/studio/document';
import { historyAfter, historyOf, historyUndone } from '../../src/studio/history';
import { ownPictureLaid, ownPictureRemoved } from '../../src/studio/own-picture-acts';
import {
  pictureSwitched,
  placesAligned,
  placesKept,
  placesShownOf,
  roofsOn,
  sunlightOnScreen,
} from '../../src/studio/picture-places';
import { roofsMoved } from '../../src/studio/roof-buildings';
import { lengthSet, lengthSizesPicture } from '../../src/studio/roof-length';
import { studioChangeOf } from '../../src/studio/studio-change';
import { historyWithPlacesKept } from '../../src/studio/true-place';
import { box, designOf, p, SHED, stairOn, TERRACE } from './roof-meet-support';

/**
 * Each roof keeps one shape and its own place on each picture (RFC "Lines go with the picture"):
 * a roof dragged on one picture stays where it was on the others; a corner moved moves on all; a
 * picture never opened starts where the roofs on screen stand.
 */
const SKY = designOf(TERRACE, SHED);
/** A whole roof moved on the picture on screen, as a drag commits it, with places kept. */
const dragged = (document: StudioDocument, index: number, east: number, north = 0) =>
  placesKept(document, roofsMoved(document, [index], { east, north }).document);
const firstCorner = (document: StudioDocument, index = 0) => document.roofs[index]?.corners[0];

describe('the places shown', () => {
  it.each([
    ['a design from before, on the sky picture', { picture: 'sky' }, 'sky'],
    ['a design from before, picked by itself', { picture: null }, 'sky'],
    ['a design from before, on your picture', { picture: 'own' }, 'own'],
    [
      'No picture, after the straight-down one',
      { picture: 'none', linesOf: 'straight_down' },
      'straight_down',
    ],
  ] as const)('%s', (_, fields, shown) => {
    expect(placesShownOf({ ...SKY, ...fields })).toBe(shown);
  });
});

describe('switching pictures', () => {
  it('the first visit starts where the roofs stand, and opens the picture left', () => {
    const down = pictureSwitched(SKY, 'straight_down');
    expect(down).toMatchObject({ picture: 'sky', linesOf: 'straight_down', shiftBy: { sky: {} } });
    expect(down.roofs).toEqual(SKY.roofs);
  });

  it('a roof dragged on one picture is back where it was on the other, both ways', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 1.25, -0.5);
    expect(firstCorner(down)).toEqual(p(1.25, -0.5));
    const sky = pictureSwitched(down, 'sky');
    expect(sky.roofs).toEqual(SKY.roofs);
    expect(pictureSwitched(sky, 'straight_down').roofs).toEqual(down.roofs);
  });

  it('a corner moved on one picture moves on every picture: the shape is one', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 2);
    const corners = (down.roofs[0]?.corners ?? []).map((c, i) =>
      i === 1 ? p(c.east + 1, c.north) : c,
    );
    const reshaped = placesKept(down, {
      ...down,
      roofs: down.roofs.map((r, i) => (i === 0 ? { ...r, corners } : r)),
    });
    expect(pictureSwitched(reshaped, 'sky').roofs[0]?.corners[1]).toEqual(p(11, 0));
  });

  it('a third picture opened first starts at the places on screen; every picture keeps its own', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 3);
    const own = dragged(pictureSwitched(down, 'own'), 0, 1);
    expect(firstCorner(pictureSwitched(down, 'own'))).toEqual(p(3, 0));
    expect(firstCorner(pictureSwitched(own, 'sky'))).toEqual(p(0, 0));
    expect(firstCorner(pictureSwitched(own, 'straight_down'))).toEqual(p(3, 0));
    expect(firstCorner(pictureSwitched(pictureSwitched(own, 'sky'), 'own'))).toEqual(p(4, 0));
  });

  it('No picture keeps the places shown and changes nothing else', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 2);
    const none = pictureSwitched(down, 'none');
    expect(none).toMatchObject({ picture: 'none', linesOf: 'straight_down', roofs: down.roofs });
  });

  it('the picture shown again is no change at all', () => {
    const down = pictureSwitched(SKY, 'straight_down');
    expect(pictureSwitched(down, 'straight_down')).toBe(down);
    const onSky = { ...SKY, picture: 'sky' as const };
    expect(pictureSwitched(onSky, 'sky')).toBe(onSky);
  });

  it('a stair room with no place of its own goes with its roof, so it lands inside it there', () => {
    const design = designOf(TERRACE, stairOn(box(2, 2, 3, 3)));
    const down = pictureSwitched(design, 'straight_down');
    const moved = placesKept(down, roofsMoved(down, [0], p(2, 0)).document);
    expect(firstCorner(pictureSwitched(moved, 'sky'), 1)).toEqual(p(2, 2));
    const fresh = {
      ...moved,
      roofs: [...moved.roofs, { ...stairOn(box(6, 2, 1, 1)), id: 'stair-2' }],
    };
    expect(roofsOn({ ...fresh, roofs: fresh.roofs }, 'sky')[2]?.corners[0]).toEqual(p(4, 2));
  });

  it('a stair room set free of its roof keeps its place on every picture', () => {
    const down = pictureSwitched(designOf(TERRACE), 'straight_down');
    const moved = placesKept(down, roofsMoved(down, [0], p(2, 0)).document);
    // Drawn after its roof moved: it has no place of its own, and stands where its roof puts it.
    const both = { ...moved, roofs: [...moved.roofs, stairOn(box(4, 2, 3, 3))] };
    const skyBefore = firstCorner(pictureSwitched(both, 'sky'), 1);
    const stair = both.roofs[1] as (typeof both.roofs)[number];
    const { on: _on, ...free } = stair;
    const freed = {
      ...both,
      roofs: [
        both.roofs[0] as (typeof both.roofs)[number],
        { ...free, corners: stair.corners.map((c) => p(c.east + 10, c.north)) },
      ],
    };
    const kept = placesKept(both, freed);
    expect(firstCorner(pictureSwitched(kept, 'sky'), 1)).toEqual(skyBefore);
  });

  it('a part moved back to where it stood keeps that place, not its roof’s', () => {
    const down = pictureSwitched(designOf(TERRACE, stairOn(box(2, 2, 3, 3))), 'straight_down');
    const both = placesKept(down, roofsMoved(down, [0], p(2, 0)).document);
    const back = placesKept(both, roofsMoved(both, [1], p(-2, 0)).document);
    expect(firstCorner(pictureSwitched(back, 'sky'), 1)).toEqual(p(2, 2));
  });

  it('a roof added on one picture stands at the same place on the others', () => {
    const down = pictureSwitched(SKY, 'straight_down');
    const added = {
      ...down,
      roofs: [...down.roofs, { ...SHED, id: 'new', corners: box(20, 0, 2, 2) }],
    };
    expect(pictureSwitched(added, 'sky').roofs[2]?.corners[0]).toEqual(p(20, 0));
  });

  it('a roof deleted leaves no place behind', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 1, 1);
    const gone = { ...down, roofs: [down.roofs[0] as (typeof down.roofs)[number]] };
    expect(Object.keys(pictureSwitched(gone, 'sky').shiftBy?.straight_down ?? {})).toEqual([]);
  });
});

describe('places kept after an edit', () => {
  it('an edit that writes the places itself is left as it is', () => {
    const down = pictureSwitched(SKY, 'straight_down');
    const moved = roofsMoved(down, [0], p(1, 0)).document;
    const own = { ...moved, shiftBy: { sky: {} } };
    expect(placesKept(down, own)).toBe(own);
  });

  it('a design no other picture was opened for moves together', () => {
    const moved = roofsMoved(SKY, [0], p(1, 0)).document;
    expect(placesKept(SKY, moved)).toBe(moved);
  });

  it('Undo hands a state back as it was; a step joined to the last one counts from before it', () => {
    const down = pictureSwitched(SKY, 'straight_down');
    const start = historyAfter(historyOf(SKY), down);
    const once = historyWithPlacesKept(
      start,
      historyAfter(start, roofsMoved(down, [0], p(1, 0)).document),
    );
    expect(historyWithPlacesKept(once, historyUndone(once))).toEqual(historyUndone(once));
    const joined = historyAfter(start, roofsMoved(down, [0], p(3, 0)).document);
    const kept = historyWithPlacesKept(once, joined);
    expect(firstCorner(pictureSwitched(kept.present, 'sky'))).toEqual(p(0, 0));
    // Keys joined into one step: each builds on the state shown, the step on the state before.
    const key2 = historyAfter(start, roofsMoved(once.present, [0], p(1, 0)).document);
    const twice = historyWithPlacesKept(once, key2);
    expect(firstCorner(twice.present)).toEqual(p(2, 0));
    expect(firstCorner(pictureSwitched(twice.present, 'sky'))).toEqual(p(0, 0));
  });
});

describe('a design as read, its places in line with its picture', () => {
  const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 2);
  it.each([
    [
      'your picture picked by an older studio over straight-down places',
      { ...down, picture: 'own' as const },
      'own',
    ],
    [
      'the sky picture picked over your picture’s places',
      { ...down, picture: 'sky' as const, linesOf: 'own' as const },
      'sky',
    ],
    ['No picture over any places', { ...down, picture: 'none' as const }, 'straight_down'],
  ])('%s', (_, design, shown) => {
    expect(placesShownOf(placesAligned(design))).toBe(shown);
  });

  it('a design in line is read as it is', () => {
    expect(placesAligned(down)).toBe(down);
  });
});

describe('what a switch is called, and your picture laid or taken off', () => {
  it('Sky to its straight-down view is a picture change, for Undo', () => {
    const down = dragged(pictureSwitched(SKY, 'straight_down'), 0, 2);
    expect(studioChangeOf(down, pictureSwitched(down, 'sky'))).toBe('picture');
  });

  it('another file laid as your picture starts at the places on screen', () => {
    const laid = {
      pictureId: '00000000-0000-4000-8000-000000000001',
      at: p(0, 0),
      turnDeg: 0,
      metresPerUnit: 0.05,
      scaleFrom: 'person',
    } as const;
    const own = dragged(ownPictureLaid(SKY, laid), 0, 2);
    const sky = pictureSwitched(own, 'sky');
    expect(firstCorner(ownPictureLaid(sky, laid))).toEqual(p(2, 0));
    const newer = { ...laid, pictureId: '00000000-0000-4000-8000-000000000002' };
    expect(firstCorner(ownPictureLaid(sky, newer))).toEqual(p(0, 0));
  });

  it('your picture taken off: the sky places show, and the places on it go', () => {
    const laid = {
      pictureId: '00000000-0000-4000-8000-000000000001',
      at: p(0, 0),
      turnDeg: 0,
      metresPerUnit: 0.05,
      scaleFrom: 'person',
    } as const;
    const own = dragged(ownPictureLaid(SKY, laid), 0, 2);
    const off = ownPictureRemoved(own);
    expect(off).toMatchObject({ picture: null, ownPicture: null, linesOf: 'sky' });
    expect(off.roofs).toEqual(SKY.roofs);
    expect(off.shiftBy?.own).toBeUndefined();
  });
});

describe('a first length', () => {
  it('typed on a sky-traced roof while your picture shows keeps the sky picture its size', () => {
    const own = pictureSwitched(SKY, 'own');
    const set = lengthSet(own, 0, 0, 20, 'typed');
    if (set.kind !== 'done') throw new Error('refused');
    expect(set.document.pictureScale).toBe(SKY.pictureScale);
    expect(roofsOn(set.document, 'sky')[1]?.corners).toEqual(SKY.roofs[1]?.corners);
  });

  it('stretches the roofs on the picture sized; on Straight-down each keeps its place', () => {
    const sky = pictureSwitched(pictureSwitched(SKY, 'straight_down'), 'sky');
    const sized = lengthSet(sky, 0, 0, 20, 'typed');
    if (sized.kind !== 'done') throw new Error('refused');
    expect(firstCorner(sized.document, 1)).toEqual(p(20, 0));
    expect(roofsOn(sized.document, 'straight_down')[1]?.corners[0]).toEqual(p(10, 0));
  });

  it.each([
    ['on the sky picture sizes it', SKY, true],
    [
      'on the straight-down picture, in true metres, sizes nothing',
      pictureSwitched(SKY, 'straight_down'),
      false,
    ],
    [
      'on a sky-traced roof while your picture shows sizes nothing: its lines are where your picture has them',
      pictureSwitched(SKY, 'own'),
      false,
    ],
  ])('%s', (_, design, sizes) => {
    expect(lengthSizesPicture(design, 0)).toBe(sizes);
  });
});

/**
 * Sunlight on the picture shown (`T-M05-002`, roof step S1, review): Sunlight is worked out at each
 * roof's Straight-down place, where the map is lined up, and laid back where the roof stands on
 * the picture shown, so its colours sit on the roof drawn.
 */
describe('a roof’s sunlight on the picture shown', () => {
  const sunlight = {
    terrace: { cellM: 1, cells: [{ east: 30.5, north: 0.5, share: 0.8 }] },
  };

  it.each([
    ['shown on the sky picture, the roof 30 m west of its Straight-down place', 'sky', 0.5],
    ['shown on Straight-down: where it was worked out', 'straight_down', 30.5],
  ] as const)('%s', (_, linesOf, east) => {
    const shown = { ...designOf(TERRACE), linesOf };
    const shifts = { straight_down: { terrace: { east: 30, north: 0 } } };
    const document = linesOf === 'sky' ? { ...shown, shiftBy: shifts } : shown;
    const cells = sunlightOnScreen(document, sunlight).terrace?.cells;
    expect(cells?.[0]).toEqual({ east, north: 0.5, share: 0.8 });
  });

  it('a roof with no sunlight has none on screen', () => {
    expect(sunlightOnScreen(designOf(TERRACE), {})).toEqual({});
  });
});
