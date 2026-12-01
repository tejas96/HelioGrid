// @vitest-environment happy-dom

import { siteGridsOf } from '@heliogrid/domain/studio-kernel';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { readSiteInPlace } from '../../src/react/site-readers';
import { useStreetSunlight } from '../../src/react/use-street-sunlight';
import { box, opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { stored } from './studio-document-origin';
import { origin, SANGLI } from './studio-origin';

/**
 * Sunlight on the whole street (`T-M05-002`, S2.6, H8): with Sunlight on in LiDAR the street's
 * metres fill in band by band from the one shade model, so a roof's metre on the street reads as
 * the roof's own; a small device works the roofs alone and says so.
 */
const ON_BLOCK = { ...TRACED, corners: box(3, 2, 13, 10), height: null };

async function sunlightOn(readers = readSiteInPlace) {
  origin.site = { ...origin.site, pin: SANGLI.pin };
  personsPlace();
  const view = await opened(true, scanned(), readers, ON_BLOCK);
  act(() => view.result.current.lidar.moves.toggle(false));
  act(() => view.result.current.lidar.moves.sunlight(true));
  return view;
}

describe('Sunlight on the street', () => {
  it('fills the whole scan, a metre a cell; a roof’s metre reads as the roof’s own', async () => {
    const view = await sunlightOn();
    // The kernel works in place here, a band at a time, with no worker: give it the time it takes.
    await waitFor(() => expect(view.result.current.site.street?.rowsDone).toBe(60), {
      timeout: 8_000,
    });
    const street = view.result.current.site.street;
    expect(street?.box).toMatchObject({ west: -30, south: -30, cellM: 1, cols: 60, rows: 60 });
    expect(street?.roofsOnly).toBe(false);
    await waitFor(() => expect(view.result.current.site.sunlight).not.toBeNull());
    const cell = view.result.current.site.sunlight?.[TRACED.id]?.cells[0];
    if (street === null || street === undefined || cell === undefined) throw new Error('no sun');
    const { box: at } = street;
    const share =
      street.shares[Math.floor(cell.north - at.south) * at.cols + Math.floor(cell.east - at.west)];
    expect(share).toBeCloseTo(cell.share, 6);
  });

  it('the street stands where the map is lined up, as the shade model’s ground does; the key reads it', async () => {
    stored.document = {
      ...stored.document,
      site: {
        dataStamp: { source: 'google_solar', quality: 'base', dataOn: '2025-10-17' },
        lineUp: { east: 2, north: -1, lift: 0 },
      },
    };
    const view = await sunlightOn();
    await waitFor(() => expect(view.result.current.site.street?.rowsDone).toBe(60), {
      timeout: 8_000,
    });
    expect(view.result.current.site.street?.box).toMatchObject({ west: -28, south: -31 });
    const shares = Array.from(view.result.current.site.street?.shares ?? []).filter(
      Number.isFinite,
    );
    const key = view.result.current.site.sunlightKey;
    expect(key?.low).toBeLessThanOrEqual(Math.min(...shares));
    expect(key?.high).toBeGreaterThanOrEqual(Math.max(...shares));
  });

  it('a small device works the roofs alone, with a metre round them, and says so', async () => {
    const view = await sunlightOn({ ...readSiteInPlace, device: { cores: 4, memoryGb: null } });
    await waitFor(() => expect(view.result.current.site.street?.roofsOnly).toBe(true), {
      timeout: 8_000,
    });
    expect(view.result.current.site.street?.box).toMatchObject({
      west: 2,
      south: 1,
      cols: 12,
      rows: 10,
    });
  });

  it('Sunlight off: no street', async () => {
    const view = await sunlightOn();
    act(() => view.result.current.lidar.moves.sunlight(false));
    expect(view.result.current.site.street).toBeNull();
  });
});

describe('a small device with no roof drawn', () => {
  it('asks for no street at all: there is no roof to colour', async () => {
    const data = scanned();
    const street = vi.fn(readSiteInPlace.street);
    const drawn = {
      roofs: [],
      scene: { prisms: [], faces: [], levels: [] },
      lineUp: { east: 0, north: 0, lift: 0 },
    };
    const { result } = renderHook(() =>
      useStreetSunlight({
        on: true,
        data,
        grids: siteGridsOf(data.areas, data.buildings),
        drawn,
        pin: SANGLI.pin,
        readers: { street, device: { cores: 4, memoryGb: null } },
      }),
    );
    await new Promise((settled) => setTimeout(settled, 50));
    expect(street).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });
});
