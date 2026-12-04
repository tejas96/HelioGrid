import { describe, expect, it } from 'vitest';
import type { Coordinate } from '../../src/format/areas';
import { EMPTY_STUDIO_DOCUMENT, type Roof, type StudioDocument } from '../../src/studio/document';
import { coordinateOf, type GroundPoint } from '../../src/studio/ground';
import type { LaidPicture, LaidPlan } from '../../src/studio/own-picture';
import { roofsOn } from '../../src/studio/picture-places';
import { drawingsAfterPinMove, PIN_FIX_REACH_M } from '../../src/studio/site-moved';

const PIN: Coordinate = { latitude: 16.845_6, longitude: 74.601_2 };
/** The pin moved this far east and north, as a stored pin: six decimals. */
const pinAt = (east: number, north: number): Coordinate => {
  const at = coordinateOf(PIN, { east, north });
  return {
    latitude: Math.round(at.latitude * 1e6) / 1e6,
    longitude: Math.round(at.longitude * 1e6) / 1e6,
  };
};

const roofAt = (corners: readonly GroundPoint[]): Roof => ({
  id: 'roof-1',
  corners,
  edges: corners.map(() => 'traced' as const),
  tracedOn: 'sky',
  height: null,
});
const SQUARE = [
  { east: 10, north: 10 },
  { east: 20, north: 10 },
  { east: 20, north: 20 },
];
const drawn = (pictureScale = 1, corners: readonly GroundPoint[] = SQUARE): StudioDocument => ({
  ...EMPTY_STUDIO_DOCUMENT,
  drawnOn: { source: 'google', takenOn: '2025-01-01' },
  roofs: [roofAt(corners)],
  pictureScale,
});
/** To the whole metre: a stored pin keeps six decimals, about 0.1 m. */
const cornersOf = (document: StudioDocument | null | undefined) =>
  document?.roofs[0]?.corners.map((c) => ({
    east: Math.round(c.east),
    north: Math.round(c.north),
  }));

describe('a drawing when the pin moves', () => {
  it.each([
    ['no pin before: the first pin moves nothing', null, pinAt(30, 0)],
    ['the same pin', PIN, PIN],
  ])('%s', (_, before, after) => {
    expect(drawingsAfterPinMove([drawn()], before, after, false)).toEqual({
      kind: 'done',
      documents: [null],
    });
  });

  it('a fix keeps each roof on its house: the roof moves back by the pin’s shift', () => {
    const answer = drawingsAfterPinMove([drawn()], PIN, pinAt(5, -3), false);
    expect(answer.kind).toBe('done');
    if (answer.kind !== 'done') return;
    expect(cornersOf(answer.documents[0])).toEqual([
      { east: 5, north: 13 },
      { east: 15, north: 13 },
      { east: 15, north: 23 },
    ]);
  });

  it('a fix on a stretched picture moves the roof by the shift stretched the same', () => {
    const answer = drawingsAfterPinMove([drawn(2)], PIN, pinAt(4, 0), false);
    expect(answer.kind === 'done' && cornersOf(answer.documents[0])).toEqual([
      { east: 2, north: 10 },
      { east: 12, north: 10 },
      { east: 12, north: 20 },
    ]);
  });

  it('a fix on a stretched picture moves the straight-down places by the shift unstretched', () => {
    const before = { ...drawn(2), linesOf: 'sky' as const, shiftBy: { straight_down: {} } };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(4, 0), false);
    const after = answer.kind === 'done' ? answer.documents[0] : null;
    expect(after && cornersOf({ ...after, roofs: roofsOn(after, 'straight_down') })).toEqual([
      { east: 6, north: 10 },
      { east: 16, north: 10 },
      { east: 16, north: 20 },
    ]);
  });

  it('a fix keeps the picture, its scale and its stamp', () => {
    const before = drawn(1.5);
    const answer = drawingsAfterPinMove([before], PIN, pinAt(5, 0), false);
    const after = answer.kind === 'done' ? answer.documents[0] : null;
    expect(after?.pictureScale).toBe(1.5);
    expect(after?.drawnOn).toEqual(before.drawnOn);
    expect(after?.roofs[0]?.edges).toEqual(before.roofs[0]?.edges);
  });

  it('a fix keeps each thing on and round the roof on its house: it goes back with the roofs', () => {
    const tank = {
      id: 't1',
      kind: 'water_tank',
      at: { east: 12, north: 12 },
      turnDeg: 0,
      on: 'roof-1',
      width: { metres: 1, setBy: 'system' as const },
      depth: { metres: 1, setBy: 'system' as const },
      height: { metres: 1.5, setBy: 'system' as const },
    };
    const block = {
      ...tank,
      id: 'n1',
      kind: 'neighbour',
      at: { east: 30, north: 0 },
      outline: SQUARE,
    };
    const before: StudioDocument = { ...drawn(), objects: [tank, block] };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(5, -3), false);
    const after = answer.kind === 'done' ? answer.documents[0] : null;
    const round = (c: GroundPoint | undefined) =>
      c && { east: Math.round(c.east), north: Math.round(c.north) };
    expect(round(after?.objects?.[0]?.at)).toEqual({ east: 7, north: 15 });
    expect(round(after?.objects?.[1]?.outline?.[0])).toEqual({ east: 5, north: 13 });
  });

  it('a design that holds only things, its roofs gone, is cleared on another site with nothing to ask', () => {
    const tree = {
      id: 't1',
      kind: 'tree',
      at: { east: 1, north: 1 },
      turnDeg: 0,
      width: { metres: 6, setBy: 'system' as const },
      depth: { metres: 6, setBy: 'system' as const },
      height: { metres: 8, setBy: 'system' as const },
    };
    const before: StudioDocument = { ...EMPTY_STUDIO_DOCUMENT, objects: [tree] };
    expect(drawingsAfterPinMove([before], PIN, pinAt(900, 0), false)).toEqual({
      kind: 'done',
      documents: [EMPTY_STUDIO_DOCUMENT],
    });
  });

  it('a design with no roofs is never written', () => {
    expect(drawingsAfterPinMove([EMPTY_STUDIO_DOCUMENT], PIN, pinAt(900, 0), false)).toEqual({
      kind: 'done',
      documents: [null],
    });
  });

  it.each([
    ['at the reach', PIN_FIX_REACH_M - 0.5, 'done'],
    ['just past it', PIN_FIX_REACH_M + 0.5, 'refused'],
    ['another town', 20_000, 'refused'],
  ])('a move %s with roofs drawn: %s', (_, east, kind) => {
    expect(drawingsAfterPinMove([drawn()], PIN, pinAt(east, 0), false).kind).toBe(kind);
  });

  it('a fix that would carry a corner past the site’s reach counts as another site', () => {
    const edge = [
      { east: 1_990, north: 0 },
      { east: 1_999, north: 0 },
      { east: 1_999, north: 5 },
    ];
    expect(drawingsAfterPinMove([drawn(1, edge)], PIN, pinAt(-20, 0), false).kind).toBe('refused');
  });

  it('another site, once asked: every roof goes, with the picture’s stamp and scale', () => {
    const answer = drawingsAfterPinMove(
      [drawn(2), EMPTY_STUDIO_DOCUMENT],
      PIN,
      pinAt(900, 0),
      true,
    );
    expect(answer).toEqual({
      kind: 'done',
      documents: [{ ...EMPTY_STUDIO_DOCUMENT, picture: null }, null],
    });
  });

  it('another site keeps a straight-down pick', () => {
    const picked = { ...drawn(), picture: 'sky' as const, linesOf: 'straight_down' as const };
    const answer = drawingsAfterPinMove([picked], PIN, pinAt(900, 0), true);
    expect(answer.kind === 'done' && answer.documents[0]?.linesOf).toBe('straight_down');
  });

  it('another site keeps the picture a person picked', () => {
    const picked = { ...drawn(), picture: 'none' as const };
    const answer = drawingsAfterPinMove([picked], PIN, pinAt(900, 0), true);
    expect(answer.kind === 'done' && answer.documents[0]?.picture).toBe('none');
  });

  it('every design of the lead is moved, the empty ones left alone', () => {
    const answer = drawingsAfterPinMove(
      [drawn(), EMPTY_STUDIO_DOCUMENT, drawn()],
      PIN,
      pinAt(5, 0),
      false,
    );
    expect(answer.kind === 'done' && answer.documents.map((d) => d === null)).toEqual([
      false,
      true,
      false,
    ]);
  });
});

/** A drone photo and a plan laid on the old place, and the old place's answers. */
const PHOTO: LaidPicture = {
  pictureId: 'photo-1',
  at: { east: 15, north: 15 },
  turnDeg: 0,
  metresPerUnit: 0.05,
  scaleFrom: 'person',
};
const PLAN: LaidPlan = {
  ...PHOTO,
  pictureId: 'plan-1',
  seeThrough: 60,
  locked: false,
  hidden: false,
  page: 1,
};
const OLD_PLACE = {
  ownPicture: PHOTO,
  plan: PLAN,
  stairsSkipped: true,
  site: {
    dataStamp: { source: 'google_solar' as const, quality: 'base' as const, dataOn: '2025-10-17' },
    changed: { dataOn: '2025-10-17', changed: true },
    floors: 2,
    lineUp: { east: -2.1, north: 2, lift: 0 },
    roadLineUp: { east: 0.6, north: -0.4, lift: 0.3 },
  },
};

/** A design whose only fact of its place is the street photo's line-up. */
const ROAD_ONLY: StudioDocument = {
  ...EMPTY_STUDIO_DOCUMENT,
  site: { roadLineUp: OLD_PLACE.site.roadLineUp },
};

describe('what a pin move keeps of the old place', () => {
  it('another site keeps nothing of the old one: its answers, line-up, photo and plan go too', () => {
    const before: StudioDocument = { ...drawn(), ...OLD_PLACE, picture: 'own' };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(900, 0), true);
    // Its own photo is the old place's: the studio picks the picture again.
    expect(answer).toEqual({ kind: 'done', documents: [EMPTY_STUDIO_DOCUMENT] });
  });

  it('another site clears the old place from a design with no roof yet, with nothing to ask', () => {
    const before: StudioDocument = { ...EMPTY_STUDIO_DOCUMENT, ...OLD_PLACE, picture: 'sky' };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(900, 0), false);
    expect(answer).toEqual({
      kind: 'done',
      documents: [{ ...EMPTY_STUDIO_DOCUMENT, picture: 'sky' }],
    });
  });

  it('a fix keeps the answers and moves a laid photo and plan with the roofs', () => {
    const before: StudioDocument = { ...drawn(2), ...OLD_PLACE };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(4, 0), false);
    const after = answer.kind === 'done' ? answer.documents[0] : null;
    // The roof's corner at 10 m east went back by the pin's 4 m, stretched by 2: to 2 m.
    expect(cornersOf(after)?.[0]).toEqual({ east: 2, north: 10 });
    expect(Math.round(after?.ownPicture?.at.east ?? 0)).toBe(7);
    expect(Math.round(after?.plan?.at.east ?? 0)).toBe(7);
    expect(after?.site).toEqual(OLD_PLACE.site);
    expect(after?.stairsSkipped).toBe(true);
  });

  it.each([
    ['a fix at the reach keeps the street photo’s line-up', PIN_FIX_REACH_M - 0.5, [ROAD_ONLY]],
    [
      'a move just past it drops the line-up with the rest of the site',
      PIN_FIX_REACH_M + 0.5,
      [EMPTY_STUDIO_DOCUMENT],
    ],
  ])('%s', (_, east, documents) => {
    const answer = drawingsAfterPinMove([ROAD_ONLY], PIN, pinAt(east, 0), false);
    expect(answer).toEqual({ kind: 'done', documents });
  });

  it('a fix moves a laid photo even before a roof is drawn', () => {
    const before: StudioDocument = { ...EMPTY_STUDIO_DOCUMENT, ownPicture: PHOTO };
    const answer = drawingsAfterPinMove([before], PIN, pinAt(4, 0), false);
    expect(
      Math.round((answer.kind === 'done' && answer.documents[0]?.ownPicture?.at.east) || 0),
    ).toBe(11);
  });
});
