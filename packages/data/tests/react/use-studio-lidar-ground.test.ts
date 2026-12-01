// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readSiteInPlace, type SiteReaders } from '../../src/react/site-readers';
import { box, opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { stored } from './studio-document-origin';
import { settle } from './studio-origin';

/**
 * Roofs on their building's ground in LiDAR (`T-M05-002`, G1) and a system roof following Scan
 * height while it is held (R6): on a site 2 m up, the scan's block tops at 11 m; a roof read 9 m
 * above its ground stands there with it.
 */
const ON_BLOCK = { ...TRACED, corners: box(3, 2, 13, 10), height: null };

describe('LiDAR stands each roof on its building’s ground', () => {
  it('a roof on a site 2 m up stands on that ground in LiDAR and in the 3D view (S2.8), its pin says its own height; in the top view, the flat picture’s datum', async () => {
    personsPlace();
    const view = await opened(true, scanned(2), readSiteInPlace, ON_BLOCK);
    await waitFor(() => expect(view.result.current.document?.roofs[0]?.height?.metres).toBe(9));
    const topOf = () => view.result.current.scene.levels[0]?.topM ?? 0;
    expect(topOf()).toBeCloseTo(9, 5);
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(topOf()).toBeCloseTo(11, 5));
    expect(view.result.current.lidar.pins[0]?.groundM).toBeCloseTo(2, 5);
    act(() => view.result.current.lidar.moves.toggle(false));
    expect(view.result.current.view).toBe('3d');
    expect(topOf()).toBeCloseTo(11, 5);
    act(() => view.result.current.moves.see('top'));
    await waitFor(() => expect(topOf()).toBeCloseTo(9, 5));
  });

  it('Scan height held: a roof at the system’s height rises with the scan; a person’s stays (R6)', async () => {
    personsPlace();
    const view = await opened(true, scanned(), readSiteInPlace, ON_BLOCK);
    await waitFor(() =>
      expect(view.result.current.document?.roofs[0]?.height?.setBy).toBe('system'),
    );
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    const topOf = () => view.result.current.scene.levels[0]?.topM ?? 0;
    const was = topOf();
    act(() => view.result.current.lidar.moves.liftMap(0.8, false));
    expect(topOf() - was).toBeCloseTo(0.8, 5);
    // Let go: the height is read again from the scan where it now lies — the same top.
    act(() => view.result.current.lidar.moves.liftMap(0.8, true));
    await waitFor(() =>
      expect(view.result.current.document?.roofs[0]?.height?.metres).toBeCloseTo(9.8, 5),
    );
    expect(topOf() - was).toBeCloseTo(0.8, 5);
  });

  it('let go: until the scan’s heights for the new lift come, a roof at the system’s height stays risen (R6)', async () => {
    let open = () => {};
    const gate = new Promise<void>((done) => {
      open = done;
    });
    // The roofs read at a lifted map wait for the gate: the read is slow, as a worker's can be.
    const readers: SiteReaders = {
      ...readSiteInPlace,
      roofs: async (input) => {
        if ((input.lineUp?.lift ?? 0) !== 0) await gate;
        return readSiteInPlace.roofs(input);
      },
    };
    personsPlace();
    const view = await opened(true, scanned(), readers, ON_BLOCK);
    await waitFor(() =>
      expect(view.result.current.document?.roofs[0]?.height?.setBy).toBe('system'),
    );
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    const topOf = () => view.result.current.scene.levels[0]?.topM ?? 0;
    const was = topOf();
    act(() => view.result.current.lidar.moves.liftMap(0.8, false));
    act(() => view.result.current.lidar.moves.liftMap(0.8, true));
    await settle();
    // Not read yet: the stored height is the old one, and the roof still stands with the scan.
    expect(view.result.current.document?.roofs[0]?.height?.metres).toBeCloseTo(9, 5);
    expect(topOf() - was).toBeCloseTo(0.8, 5);
    act(() => open());
    await waitFor(() =>
      expect(view.result.current.document?.roofs[0]?.height?.metres).toBeCloseTo(9.8, 5),
    );
    expect(topOf() - was).toBeCloseTo(0.8, 5);
  });

  it('in LiDAR the design drawn — what the scan is cut under — stands at the straight-down places (H7)', async () => {
    stored.document = {
      ...stored.document,
      truePlaceBy: { [TRACED.id]: 'person' },
      shiftBy: { straight_down: { [TRACED.id]: { east: 2, north: 0 } } },
    };
    const view = await opened();
    const westOf = () => view.result.current.shown?.roofs[0]?.corners[0]?.east;
    expect(westOf()).toBeCloseTo(0, 5);
    act(() => view.result.current.lidar.moves.toggle(false));
    expect(westOf()).toBeCloseTo(2, 5);
  });
});

/**
 * The plain 3D view stands in the real street (`T-M05-002`, S2.8, L11): with a scan, the 3D view
 * draws the scan round the roofs and the roofs at their true places, as LiDAR does; the top view
 * keeps the picture and its places; with no scan, the 3D view is as it was.
 */
describe('the plain 3D view in the real street', () => {
  const lined = () => {
    stored.document = {
      ...stored.document,
      truePlaceBy: { [TRACED.id]: 'person' },
      shiftBy: { straight_down: { [TRACED.id]: { east: 2, north: 0 } } },
    };
  };

  it('3D with a scan: the scan is built and the roofs stand at their true places; the top view keeps the picture’s', async () => {
    lined();
    const view = await opened();
    const westOf = () => view.result.current.shown?.roofs[0]?.corners[0]?.east;
    act(() => view.result.current.moves.see('top'));
    expect(westOf()).toBeCloseTo(0, 5);
    act(() => view.result.current.moves.see('3d'));
    expect(view.result.current.lidar.view.on).toBe(false);
    // Until the scan's mesh is in, the 3D view stays on the picture's places: nothing floats.
    expect(westOf()).toBeCloseTo(0, 5);
    await waitFor(() => expect(view.result.current.lidar.mesh).not.toBeNull(), { timeout: 5_000 });
    expect(westOf()).toBeCloseTo(2, 5);
    // The camera frames the roofs where they are drawn.
    expect(view.result.current.fit?.west).toBeCloseTo(2, 5);
  });

  it('3D with no scan: as it was, at the picture’s places, no scan built', async () => {
    lined();
    const view = await opened(true, null);
    act(() => view.result.current.moves.see('3d'));
    expect(view.result.current.shown?.roofs[0]?.corners[0]?.east).toBeCloseTo(0, 5);
    expect(view.result.current.lidar.mesh).toBeNull();
  });
});
