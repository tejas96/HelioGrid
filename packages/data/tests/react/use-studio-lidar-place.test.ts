// @vitest-environment happy-dom

import { roofsOn, type StudioDocument } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { readSiteInPlace } from '../../src/react/site-readers';
import { opened, personsPlace, scanned, TRACED } from './lidar-origin';
import { stored } from './studio-document-origin';
import { settle } from './studio-origin';

/**
 * The system's place through the real client (`T-M05-002`, B2, M2, M4, M9): on a sure fit the
 * system puts a roof's straight-down place on the scan in one quiet save, says it once, and never
 * moves a place the person set; Back to automatic hands it back.
 */
describe('the system’s place on the scan', () => {
  it('on a sure fit the system sets the straight-down place in one quiet save, and says it once (B2, M2)', async () => {
    const view = await opened();
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() =>
      expect(view.result.current.lidar.foot).toEqual({ kind: 'placed', count: 1 }),
    );
    const placed = view.result.current.document;
    if (placed === null) throw new Error('no design');
    // On the scan at its straight-down place; where it was traced on the sky picture, it stays.
    expect(roofsOn(placed, 'straight_down')[0]?.corners[0]?.east).toBeCloseTo(3, 1);
    expect(roofsOn(placed, 'straight_down')[0]?.corners[0]?.north).toBeCloseTo(2, 1);
    expect(placed.roofs[0]?.corners).toEqual(TRACED.corners);
    expect(placed.truePlaceBy).toEqual({ [TRACED.id]: 'system' });
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    // Not an Undo step.
    expect(view.result.current.canUndo).toBe(false);
    // Closed and opened again: on the scan already, nothing more is placed or said or saved.
    act(() => view.result.current.lidar.moves.toggle(false));
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    await settle();
    expect(view.result.current.lidar.foot).toBeNull();
    expect(stored.saves).toHaveLength(1);
  });

  it('a reader’s open places nothing it saves, and says nothing (Q-B15)', async () => {
    const view = await opened(false);
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    await settle();
    expect(view.result.current.lidar.foot).toBeNull();
    expect(stored.saves).toHaveLength(0);
  });

  it('a place the person set is never moved by the system (R1)', async () => {
    personsPlace();
    const view = await opened();
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    await waitFor(() => expect(view.result.current.lidar.sheet?.status?.kind).toBe('off'));
    expect(view.result.current.lidar.foot).toBeNull();
    expect(stored.saves).toHaveLength(0);
  });

  it('an unclear read is not a sure fit: the roof stays where it is drawn (M4)', async () => {
    // A scan block with a steep ridge: the read where the roof would sit is unclear.
    const ridged = scanned();
    const view = await opened(true, ridged, {
      ...readSiteInPlace,
      fits: async (ask) =>
        (await readSiteInPlace.fits(ask)).map((fit) => ({
          ...fit,
          reads: Object.fromEntries(
            Object.entries(fit.reads).map(([id, read]) => [
              id,
              read.kind === 'roof' ? { ...read, clear: false } : read,
            ]),
          ),
        })),
    });
    act(() => view.result.current.lidar.moves.toggle(false));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    await waitFor(() => expect(view.result.current.lidar.sheet?.status?.kind).toBe('unclear'));
    expect(view.result.current.lidar.foot).toBeNull();
    expect(stored.saves).toHaveLength(0);
  });

  it('Back to automatic hands place and height back: the system puts the roof on the scan (M9, Q-B14)', async () => {
    personsPlace();
    const view = await opened();
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    await waitFor(() => expect(view.result.current.lidar.sheet?.mine).toBe(true));
    act(() => view.result.current.lidar.moves.backToAutomatic());
    await waitFor(() => {
      const placed = view.result.current.document;
      expect(placed?.truePlaceBy?.[TRACED.id]).toBe('system');
      expect(placed?.roofs[0]?.height?.setBy).toBe('system');
      expect(roofsOn(placed as StudioDocument, 'straight_down')[0]?.corners[0]?.east).toBeCloseTo(
        3,
        1,
      );
    });
    expect(view.result.current.lidar.sheet?.mine).toBe(false);
    // One Undo takes the hand-back back.
    act(() => view.result.current.moves.undo());
    expect(view.result.current.document?.truePlaceBy?.[TRACED.id]).toBe('person');
  });

  it('an old design with a roof moved by hand: its place reads as the person’s, so Back to automatic shows (review #4)', async () => {
    stored.document = {
      ...stored.document,
      shiftBy: { straight_down: { [TRACED.id]: { east: 1, north: 0 } } },
    };
    const view = await opened(true, scanned(), readSiteInPlace, { ...TRACED, height: null });
    await waitFor(() =>
      expect(view.result.current.document?.roofs[0]?.height?.setBy).toBe('system'),
    );
    act(() => view.result.current.lidar.moves.toggle(false));
    await waitFor(() => expect(view.result.current.lidar.scan).toBe('in'));
    act(() => view.result.current.lidar.moves.tapRoof(0));
    await waitFor(() => expect(view.result.current.lidar.sheet?.mine).toBe(true));
  });
});
