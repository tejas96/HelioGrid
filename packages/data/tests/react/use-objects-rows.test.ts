// @vitest-environment happy-dom

import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { down, withATank } from './objects-hand-origin';
import { stored } from './studio-document-origin';

/**
 * A row kept as one thing (`T-M05-003`; owner 2026-12-05: "three tanks are one thing"), through
 * the studio's own hook: Rows keeps the count on the thing, a tap on any part picks the whole row,
 * one drag moves it, one Undo takes it back, and Delete takes it all.
 */
describe('a row kept as one thing', () => {
  const row = async () => {
    const view = await withATank();
    act(() => view.result.current.objects.moves.openRows());
    act(() => view.result.current.objects.moves.setRows({ across: 3, down: 1, gapM: 0.5 }));
    const saves = stored.saves.length;
    act(() => view.result.current.objects.moves.placeRows());
    await waitFor(() => expect(stored.saves).toHaveLength(saves + 1));
    return view;
  };

  it('Rows keeps one thing of three: one save, the first tank where it stood, listed once', async () => {
    const view = await row();
    const kept = stored.saves.at(-1)?.objects ?? [];
    expect(kept).toHaveLength(1);
    expect(kept[0]?.rows).toEqual({ across: 3, down: 1, gapM: 0.5 });
    const shown = view.result.current.objectsDrawn.shown[0];
    expect(shown?.parts).toHaveLength(3);
    expect(shown?.parts[0]?.at.east).toBeCloseTo(4, 2);
    expect(view.result.current.objects.list).toEqual([
      expect.objectContaining({ kind: 'water_tank', count: 3 }),
    ]);
    expect(view.result.current.objects.picked?.rows).toEqual({ across: 3, down: 1, gapM: 0.5 });
  });

  it('a tap on any tank picks the whole row; one drag moves all three; one Undo takes it back', async () => {
    const view = await row();
    act(() => view.result.current.objects.moves.pick(null));
    const third = view.result.current.objectsDrawn.shown[0]?.parts[2]?.at;
    act(() => {
      view.result.current.objects.moves.tapAt(down(third?.east ?? 0, third?.north ?? 0));
    });
    expect(view.result.current.objects.picked?.rows?.across).toBe(3);
    const before = stored.saves.at(-1)?.objects?.[0]?.at;
    let held = false;
    act(() => {
      held = view.result.current.objects.moves.grab(down(third?.east ?? 0, third?.north ?? 0));
    });
    expect(held).toBe(true);
    act(() =>
      view.result.current.objects.moves.dragTo(down((third?.east ?? 0) + 1, third?.north ?? 0)),
    );
    act(() => view.result.current.objects.moves.drop());
    await waitFor(() =>
      expect(stored.saves.at(-1)?.objects?.[0]?.at.east).toBeCloseTo((before?.east ?? 0) + 1, 1),
    );
    expect(stored.saves.at(-1)?.objects).toHaveLength(1);
    act(() => view.result.current.moves.undo());
    expect(view.result.current.document?.objects?.[0]?.at.east).toBeCloseTo(before?.east ?? 0, 2);
  });

  it('Rows on a row opens on its own numbers; one across and one down is a tank alone again', async () => {
    const view = await row();
    // Other numbers tried and left unkept do not stick to the row.
    act(() => view.result.current.objects.moves.openRows());
    act(() => view.result.current.objects.moves.setRows({ across: 5, down: 2, gapM: 1 }));
    act(() => view.result.current.objects.moves.closePanel());
    act(() => view.result.current.objects.moves.openRows());
    expect(view.result.current.objects.rows).toEqual({ across: 3, down: 1, gapM: 0.5 });
    act(() => view.result.current.objects.moves.setRows({ across: 1, down: 1, gapM: 0.5 }));
    act(() => view.result.current.objects.moves.placeRows());
    await waitFor(() => expect(stored.saves.at(-1)?.objects?.[0]?.rows).toBeUndefined());
    expect(stored.saves.at(-1)?.objects?.[0]?.at.east).toBeCloseTo(4, 2);
  });

  it('a row of round tanks still turns; Delete takes the whole row', async () => {
    const view = await row();
    expect(view.result.current.objects.picked?.turnable).toBe(true);
    act(() => view.result.current.objects.moves.remove());
    await waitFor(() => expect(stored.saves.at(-1)?.objects).toHaveLength(0));
  });
});
