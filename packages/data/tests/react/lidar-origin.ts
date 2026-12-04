import type { SiteDataWire, StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { gridToWire } from '@heliogrid/domain/studio-kernel';
import { waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { expect } from 'vitest';
import {
  readSiteInPlace,
  SiteReaderProvider,
  type SiteReaders,
} from '../../src/react/site-readers';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { stored } from './studio-document-origin';
import {
  aDesign,
  DESIGNS_ROLE,
  designId,
  mountedOver,
  origin,
  READS_ONLY_ROLE,
} from './studio-origin';

/** LiDAR's test site: a roof traced off a 9 m block the scan sees, and the studio opened on it. */

export const box = (west: number, south: number, east: number, north: number) => [
  { east: west, north: south },
  { east, north: south },
  { east, north },
  { east: west, north },
];
/** A roof traced 3 m west and 2 m south of where the scan sees its building. */
export const TRACED: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000911',
  corners: box(0, 0, 10, 8),
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: { metres: 4, setBy: 'person' },
};
const BUILDING = box(3, 2, 13, 10);

/**
 * The scan: a 9 m block on flat ground, a quarter metre a cell, 60 m round the pin; with `groundM`,
 * the whole site stands that high, as a site on a hill. `size` is the scan's side in metres: a test
 * that works every metre of the scan (Sunlight on the street) takes a smaller one, which still
 * holds the block, so it is quick on a slow machine too.
 */
export function scanned(groundM = 0, size = 60): SiteDataWire {
  const stepM = 0.25;
  const cols = size / stepM;
  const heights = new Float32Array(cols * cols);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const east = -size / 2 + (col + 0.5) * stepM;
      const north = -size / 2 + (row + 0.5) * stepM;
      heights[row * cols + col] =
        groundM + (east > 3 && east < 13 && north > 2 && north < 10 ? 9 : 0);
    }
  }
  const grid = gridToWire({ west: -size / 2, south: -size / 2, stepM, cols, rows: cols, heights });
  return {
    source: 'google_solar',
    quality: 'base',
    dataOn: '2025-10-17',
    areas: [{ grid, surround: grid }],
    buildings: [{ outline: BUILDING, groundM, heightM: null, floorsAbove: null }],
    eaves: [],
    faces: [],
    straightDown: null,
    farHorizon: null,
    timeZone: 'Asia/Kolkata',
    credits: ['google_solar'],
    gaps: [],
  };
}

/**
 * The roofs' straight-down places are the person's: the system leaves them where they are drawn,
 * so a test of something else measures that alone, with no system save landing under it.
 */
export function personsPlace(...ids: readonly string[]) {
  const all = ids.length === 0 ? [TRACED.id] : ids;
  stored.document = {
    ...stored.document,
    truePlaceBy: Object.fromEntries(all.map((id) => [id, 'person' as const])),
  };
}

export async function opened(
  editor = true,
  data: SiteDataWire | null = scanned(),
  readers: SiteReaders = readSiteInPlace,
  /** `null`: a design with no roof drawn yet. */
  roof: StudioDocumentWire['roofs'][number] | null = TRACED,
  /** More roofs after the first, in the design's order. */
  others: readonly StudioDocumentWire['roofs'][number][] = [],
) {
  origin.designs = [aDesign(1)];
  origin.roles = [editor ? DESIGNS_ROLE : READS_ONLY_ROLE];
  stored.siteData = data;
  stored.document = {
    ...stored.document,
    drawnOn: { source: 'google', takenOn: null },
    roofs: roof === null ? [...others] : [roof, ...others],
  };
  const view = mountedOver(
    () => useStudioScreen(designId(1), IN_FORMATS),
    undefined,
    (children) => createElement(SiteReaderProvider, { value: readers }, children),
  );
  const roofs = (roof === null ? 0 : 1) + others.length;
  await waitFor(() => expect(view.result.current.document?.roofs).toHaveLength(roofs));
  if (editor) await waitFor(() => expect(view.result.current.editing.kind).toBe('editor'));
  await waitFor(() => expect(view.result.current.site.read.kind).not.toBe('loading'));
  return view;
}
