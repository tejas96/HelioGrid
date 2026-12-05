// @vitest-environment happy-dom

import type { StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { stored } from './studio-document-origin';
import { aDesign, DESIGNS_ROLE, designId, mountedOver, origin } from './studio-origin';

/**
 * The hand on a thing in the Objects step (`T-M05-003`, frames 7 and 10), through the studio's own
 * hook: a press on the picked thing takes hold of it, the thing follows the drag with its lengths to
 * the two nearest sides, and one release is one save and one Undo step.
 */
const ROOF: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000951',
  corners: [
    { east: 0, north: 0 },
    { east: 10, north: 0 },
    { east: 10, north: 8 },
    { east: 0, north: 8 },
  ],
  edges: ['traced', 'traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: null,
};
/** A press straight down on a point of the plan. */
const down = (east: number, north: number) => () => ({ east, north });

/** The step open with one tank placed at (4, 3) and picked. */
async function withATank() {
  origin.roles = [DESIGNS_ROLE];
  origin.designs = [aDesign(1)];
  stored.document = { ...stored.document, roofs: [ROOF], objects: [] };
  const view = mountedOver(() => useStudioScreen(designId(1), IN_FORMATS));
  await waitFor(() => expect(view.result.current.editing.kind).toBe('editor'));
  act(() => view.result.current.objects.moves.open());
  act(() => view.result.current.objects.moves.pickKind('water_tank'));
  act(() => {
    view.result.current.objects.moves.tapAt(down(4, 3));
  });
  await waitFor(() => expect(stored.saves.at(-1)?.objects).toHaveLength(1));
  return view;
}

describe('dragging a thing', () => {
  it('a press off the picked thing is the camera’s; on it, the thing is held', async () => {
    const view = await withATank();
    expect(view.result.current.objects.moves.grab(down(8, 7))).toBe(false);
    let held = false;
    act(() => {
      held = view.result.current.objects.moves.grab(down(4, 3));
    });
    expect(held).toBe(true);
  });

  it('the thing follows the drag with its two lengths, and one release is one save', async () => {
    const view = await withATank();
    const saves = stored.saves.length;
    act(() => {
      view.result.current.objects.moves.grab(down(4, 3));
    });
    act(() => view.result.current.objects.moves.dragTo(down(6, 5)));
    act(() => view.result.current.objects.moves.dragTo(down(7, 2)));
    const tank = view.result.current.objectsDrawn.shown.find((thing) => thing.ring === 'picked');
    expect(tank?.at).toEqual({ east: 7, north: 2 });
    // Nearest: the south side, then the east side — each its own way.
    const ways = view.result.current.objectsDrawn.lengths.map(({ way }) => [
      Math.round(way.east),
      Math.round(way.north),
    ]);
    expect(ways).toEqual([
      [0, -1],
      [1, 0],
    ]);
    // Nothing is saved while it is held.
    expect(stored.saves).toHaveLength(saves);
    act(() => view.result.current.objects.moves.drop());
    await waitFor(() =>
      expect(stored.saves.at(-1)?.objects?.[0]?.at).toEqual({ east: 7, north: 2 }),
    );
    expect(stored.saves).toHaveLength(saves + 1);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.document?.objects?.[0]?.at).toEqual({ east: 4, north: 3 });
  });

  it('dragged off the roof it stands on the ground; a drag let go of puts nothing back wrong', async () => {
    const view = await withATank();
    act(() => {
      view.result.current.objects.moves.grab(down(4, 3));
    });
    act(() => view.result.current.objects.moves.dragTo(down(14, 3)));
    act(() => view.result.current.objects.moves.drop());
    await waitFor(() =>
      expect(stored.saves.at(-1)?.objects?.[0]?.at).toEqual({ east: 14, north: 3 }),
    );
    expect(stored.saves.at(-1)?.objects?.[0]?.on).toBeUndefined();
    const saves = stored.saves.length;
    act(() => {
      view.result.current.objects.moves.grab(down(14, 3));
    });
    act(() => view.result.current.objects.moves.dragTo(down(2, 2)));
    act(() => view.result.current.objects.moves.dropCancel());
    expect(view.result.current.objectsDrawn.shown[0]?.at).toEqual({ east: 14, north: 3 });
    expect(stored.saves).toHaveLength(saves);
  });
});
