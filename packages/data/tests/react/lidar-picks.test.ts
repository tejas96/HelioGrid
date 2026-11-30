import { IN_FORMATS, LIDAR_START, type Roof, type StudioDocument } from '@heliogrid/domain';
import { type BuildingScanFit, buildingsOf } from '@heliogrid/domain/studio-kernel';
import { describe, expect, it } from 'vitest';
import { lidarPicksOf } from '../../src/react/lidar-picks';

/** What LiDAR picks and says against the scan (`T-M05-002`, A7). */
const FACTS = { ...IN_FORMATS.roof, storeyHeightM: IN_FORMATS.storeyHeightM };
const box = (west: number, south: number): Roof['corners'] => [
  { east: west, north: south },
  { east: west + 8, north: south },
  { east: west + 8, north: south + 6 },
  { east: west, north: south + 6 },
];
const roofOf = (id: string, west: number, height: Roof['height'] = null): Roof => ({
  id,
  corners: box(west, 0),
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height,
});
const fitOf = (id: string, heightM: number, shift: BuildingScanFit['shift'] = null) =>
  ({
    shift,
    beyondReach: false,
    reads: { [id]: { kind: 'roof', heightM, clear: true } },
    ranges: {},
  }) as unknown as BuildingScanFit;
const designOf = (...roofs: Roof[]): StudioDocument =>
  ({ schemaVersion: 1, picture: 'sky', drawnOn: null, roofs, pictureScale: 1 }) as StudioDocument;

function picks(
  document: StudioDocument,
  fits: BuildingScanFit[],
  last: Map<string, BuildingScanFit> | null,
) {
  const buildings = buildingsOf(document);
  return lidarPicksOf({
    document,
    view: {
      ...LIDAR_START,
      on: true,
      move: { tab: 'roofs', picked: document.roofs.map((r) => r.id) },
    },
    buildings,
    fits,
    lastFits: last,
    facts: FACTS,
    heightPick: 0,
    heightOf: (index) => document.roofs[index]?.height?.metres ?? 3,
  });
}

describe('a height the system set from its read is never off (C11)', () => {
  it.each([
    [
      'the system’s 9.3 from a 9.25 read',
      { metres: 9.3, setBy: 'system', tier: 'derived' } as const,
      false,
    ],
    ['a person’s 9.6 against a 9.25 read', { metres: 9.6, setBy: 'person' } as const, true],
  ])('%s: off %s', (_why, height, off) => {
    const design = designOf(roofOf('a', 0, height));
    const result = picks(design, [fitOf('a', 9.25)], null);
    expect(result.status?.kind === 'off').toBe(off);
  });
});

describe('the last fits are matched by roof id, never by number (C14b)', () => {
  it('a building renumbered by an edit keeps its own fit', () => {
    // Asked as [a, b]; b sat off. The design now lists b first.
    const last = new Map([
      ['a', fitOf('a', 9)],
      ['b', fitOf('b', 9, { east: 2, north: 0 })],
    ]);
    const design = designOf(roofOf('b', 40), roofOf('a', 0));
    const result = picks(design, [], last);
    expect(result.offBuildings.map((one) => design.roofs[one.roofs[0] ?? -1]?.id)).toEqual(['b']);
  });
});
