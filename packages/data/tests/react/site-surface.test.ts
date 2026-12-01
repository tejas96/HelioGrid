import { IN_FORMATS, type StudioDocument } from '@heliogrid/domain';
import { siteGridsOf } from '@heliogrid/domain/studio-kernel';
import { describe, expect, it } from 'vitest';
import { sunRoofsAt } from '../../src/react/site-surface';
import { box, scanned, TRACED } from './lidar-origin';

/** The shade model stands each drawn roof on its building's ground (`T-M05-002`, G1). */
const FACTS = { ...IN_FORMATS.roof, storeyHeightM: IN_FORMATS.storeyHeightM };
const roof = {
  ...TRACED,
  corners: box(3, 2, 13, 10),
  height: { metres: 9, setBy: 'person' as const },
};
const design = {
  schemaVersion: 1,
  picture: 'sky',
  drawnOn: null,
  roofs: [roof],
  pictureScale: 1,
} as unknown as StudioDocument;

describe('the drawn roofs as the shade model reads them', () => {
  it.each([
    ['on a site 2 m up: on that ground', 2, 11],
    ['on flat ground: on the datum', 0, 9],
  ])('%s', (_why, groundM, topM) => {
    const data = scanned(groundM);
    const grids = siteGridsOf(data.areas, data.buildings);
    const drawn = sunRoofsAt(design, design.roofs, FACTS, 16.9, null, grids);
    expect(drawn?.scene.levels[0]?.topM).toBeCloseTo(topM, 5);
  });
});
