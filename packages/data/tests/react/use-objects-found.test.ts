// @vitest-environment happy-dom

import type { SiteDataWire, StudioDocumentWire } from '@heliogrid/contracts';
import { gridToWire } from '@heliogrid/domain/studio-kernel';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { box, opened } from './lidar-origin';
import { origin } from './studio-origin';

/**
 * The found things through the studio's own hook (`T-M05-003`, chunk 4), on a scan of a 9 m house
 * with a stair room on its roof and a tank beside it: what the finder offers, and what each answer
 * does to the design.
 */
const HOUSE = box(3, 2, 13, 10);
/** The stair room the scan shows on the roof: 3 m square, 2.8 m over the deck. */
const ROOM = box(6, 5, 9, 8);
/** A tank on the roof: 1 m square, 1.5 m over the deck. */
const TANK = box(10.5, 3.5, 11.5, 4.5);
const DECK_M = 9;

const inside = (east: number, north: number, [sw, , ne]: { east: number; north: number }[]) =>
  sw !== undefined &&
  ne !== undefined &&
  east > sw.east &&
  east < ne.east &&
  north > sw.north &&
  north < ne.north;

/** The scan: the house, the stair room and the tank on it, flat ground round them. */
function scan(): SiteDataWire {
  const size = 40;
  const stepM = 0.25;
  const cols = size / stepM;
  const heights = new Float32Array(cols * cols);
  for (let row = 0; row < cols; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const east = -size / 2 + (col + 0.5) * stepM;
      const north = -size / 2 + (row + 0.5) * stepM;
      const up = inside(east, north, ROOM)
        ? DECK_M + 2.8
        : inside(east, north, TANK)
          ? DECK_M + 1.5
          : inside(east, north, HOUSE)
            ? DECK_M
            : 0;
      heights[row * cols + col] = up;
    }
  }
  const grid = gridToWire({ west: -size / 2, south: -size / 2, stepM, cols, rows: cols, heights });
  return {
    source: 'google_solar',
    quality: 'base',
    dataOn: '2025-10-17',
    areas: [{ grid, surround: grid }],
    buildings: [{ outline: HOUSE, groundM: 0, heightM: null, floorsAbove: null }],
    eaves: [],
    faces: [],
    straightDown: null,
    farHorizon: null,
    timeZone: 'Asia/Kolkata',
    credits: ['google_solar'],
    gaps: [],
  };
}

/** The roof drawn on the house, its height the person's. */
const ROOF: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000961',
  corners: HOUSE,
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: { metres: DECK_M, setBy: 'person' },
};
/** A tap straight down on a point of the plan. */
const down = (east: number, north: number) => () => ({ east, north });

async function inTheStep() {
  // The finder reads the sun at the site's pin.
  origin.site = { ...origin.site, pin: { latitude: 18.52, longitude: 73.86 } };
  const view = await opened(true, scan(), undefined, ROOF);
  act(() => view.result.current.objects.moves.open());
  await waitFor(() => expect(view.result.current.objects.note?.kind).toBe('found'));
  return view;
}

describe('a found stair room', () => {
  it('Go to Roof opens the Roof step drawing its outline, one Close shape from a roof', async () => {
    const view = await inTheStep();
    act(() => {
      view.result.current.objects.moves.tapAt(down(7.5, 6.5));
    });
    expect(view.result.current.objects.picked?.roofPart).toBe(true);
    expect(view.result.current.objects.note?.kind).toBe('roof_part');
    act(() => view.result.current.objects.moves.toRoof());
    expect(view.result.current.objects.here).toBe(false);
    const step = view.result.current.roofStep;
    expect(step.kind).toBe('drawing');
    if (step.kind !== 'drawing') return;
    expect(step.corners).toHaveLength(4);
    expect(step.corners[0]?.east).toBeCloseTo(6, 0);
    expect(step.corners[2]?.north).toBeCloseTo(8, 0);
  });

  it('its + tile starts drawing in the Roof step', async () => {
    const view = await inTheStep();
    act(() => view.result.current.objects.moves.openKinds());
    act(() => view.result.current.objects.moves.pickKind('stair_room'));
    expect(view.result.current.objects.here).toBe(false);
    const step = view.result.current.roofStep;
    expect(step.kind === 'drawing' && step.corners).toEqual([]);
  });
});
