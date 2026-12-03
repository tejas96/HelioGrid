import { IN_FORMATS, LIDAR_START, type Roof, type StudioDocument } from '@heliogrid/domain';
import { buildingsOf } from '@heliogrid/domain/studio-kernel';
import { describe, expect, it } from 'vitest';
import { lidarPicksOf } from '../../src/react/lidar-picks';
import { type LidarScreenFacts, lidarScreenOf } from '../../src/react/lidar-screen-of';

/**
 * A roof's sun on its sheet in LiDAR (`T-M05-002`, S2.6, R19): the screen is handed what to say —
 * Sunlight's one figure while Sunlight shows, nothing else — and holds no rule of its own.
 */
const FACTS = { ...IN_FORMATS.roof, storeyHeightM: IN_FORMATS.storeyHeightM };
const roof: Roof = {
  id: 'a',
  corners: [
    { east: 0, north: 0 },
    { east: 8, north: 0 },
    { east: 8, north: 6 },
    { east: 0, north: 6 },
  ],
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: null,
};
const document = {
  schemaVersion: 1,
  picture: 'sky',
  drawnOn: null,
  roofs: [roof],
  pictureScale: 1,
} as StudioDocument;
/** Two metres of the roof, a half and three quarters of the year's sun: 0.625 over the roof. */
const SUNLIGHT = {
  a: {
    cellM: 1,
    cells: [
      { east: 1, north: 1, share: 0.5 },
      { east: 2, north: 1, share: 0.75 },
    ],
  },
};

function sheetSun(over: Partial<LidarScreenFacts>) {
  const buildings = buildingsOf(document);
  const picks = lidarPicksOf({
    document,
    sheetRoof: 0,
    editable: true,
    buildings,
    fits: null,
    facts: FACTS,
    heightOf: () => 3,
  });
  const screen = lidarScreenOf({
    view: { ...LIDAR_START, on: true, look: 'sunlight' },
    scan: 'in',
    mesh: null,
    photo: null,
    editable: true,
    document,
    buildings,
    picks,
    siteLineUp: { east: 0, north: 0 },
    sunlight: SUNLIGHT,
    drag: null,
    holding: false,
    onScan: false,
    movedM: null,
    mapDrag: null,
    placed: null,
    grounds: undefined,
    roofsOnly: false,
    yieldPerKwp: 1754,
    ...over,
  } as LidarScreenFacts);
  return screen.sheet?.sun;
}

describe('a roof’s sun on its sheet: Sunlight’s one figure, while Sunlight shows (R19)', () => {
  it('a place with a yield: kWh per kWp, with its share', () => {
    expect(sheetSun({})).toEqual({ kind: 'kwh', kwh: 1096, share: 0.625 });
  });

  it('no yield for the place: the share alone', () => {
    expect(sheetSun({ yieldPerKwp: null })).toEqual({ kind: 'share', share: 0.625 });
  });

  it('until the roof’s sunlight comes: nothing', () => {
    expect(sheetSun({ sunlight: null })).toBeNull();
    expect(sheetSun({ sunlight: { a: { cellM: 1, cells: [] } } })).toBeNull();
  });

  it.each(['photo', 'heights'] as const)(
    'in the %s look: nothing, with its sunlight in',
    (look) => {
      expect(sheetSun({ view: { ...LIDAR_START, on: true, look } })).toBeNull();
    },
  );
});
