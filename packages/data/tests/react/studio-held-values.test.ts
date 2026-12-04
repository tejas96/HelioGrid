// @vitest-environment happy-dom

import type { StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { createElement, type ReactNode, StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import { STUDIO_HELD_FIELDS, useSteadyStudio } from '../../src/react/steady-studio';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { stored } from './studio-document-origin';
import { aDesign, designId, mountedOver, origin } from './studio-origin';

/**
 * A value held in the hand (a height on its slider) never outlives what it belongs to, and the
 * studio's moves never read an old state: whatever ends the hold — a release, Undo, a delete, a
 * view switch — leaves the value shown and the value saved the same. Run in StrictMode, where a
 * render is done twice and a thrown-away render would leave a wrong value behind.
 */
/** A thing on the roof: the Objects step's view stays one object while a height slides too. */
const TANK = {
  id: '01a50000-0000-7000-8000-000000000961',
  kind: 'water_tank',
  at: { east: 2, north: 2 },
  turnDeg: 0,
  on: '01a50000-0000-7000-8000-000000000901',
  width: { metres: 1, setBy: 'system' as const },
  depth: { metres: 1, setBy: 'system' as const },
  height: { metres: 1.5, setBy: 'system' as const },
};
const RECTANGLE: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000901',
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

const strict = (children: ReactNode): ReactNode => createElement(StrictMode, null, children);

async function opened() {
  origin.designs = [aDesign(1)];
  stored.document = { ...stored.document, roofs: [RECTANGLE], objects: [TANK] };
  let renders = 0;
  const view = mountedOver(
    () => {
      renders += 1;
      return useStudioScreen(designId(1), IN_FORMATS);
    },
    undefined,
    strict,
  );
  await waitFor(() => expect(view.result.current.document?.roofs).toHaveLength(1));
  await waitFor(() => expect(view.result.current.editing.kind).toBe('editor'));
  act(() => view.result.current.moves.see('3d'));
  act(() => view.result.current.moves.openRoof(0));
  return { view, renders: () => renders };
}

const heights = () => stored.saves.map((save) => save.roofs[0]?.height ?? null);

describe('a held height never outlives what it belongs to', () => {
  it('slide, then Undo: nothing is left in the hand and nothing is saved', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(6));
    act(() => view.result.current.moves.undo());
    expect(view.result.current.heightHeld).toBe(false);
    expect(view.result.current.roofSheet?.height.metres).toBe(3);
    expect(stored.saves).toHaveLength(0);
  });

  it('slide and let go is one undo step: one Undo puts the height back', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(4.5));
    act(() => view.result.current.moves.slideHeight(5));
    act(() => view.result.current.moves.keepHeight());
    await waitFor(() => expect(heights()).toEqual([{ metres: 5, setBy: 'person' }]));
    act(() => view.result.current.moves.undo());
    await waitFor(() => expect(heights()).toEqual([{ metres: 5, setBy: 'person' }, null]));
    expect(view.result.current.roofSheet?.height.metres).toBe(3);
  });

  it('slide, then the roof is deleted: letting go saves no height and the sheet is gone', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(6));
    act(() => view.result.current.moves.deleteRoofAt(0));
    act(() => view.result.current.moves.keepHeight());
    await waitFor(() => expect(view.result.current.document?.roofs).toHaveLength(0));
    // The delete's own save lands before the next test sets its document.
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    expect(view.result.current.roofSheet).toBeNull();
    expect(view.result.current.heightHeld).toBe(false);
    expect(stored.saves.every((save) => save.roofs.length === 0)).toBe(true);
  });

  it('slide, then the touch is taken back: the height shown is the one saved', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(6));
    act(() => void view.result.current.moves.dropHeight());
    expect(view.result.current.heightHeld).toBe(false);
    expect(view.result.current.roofSheet?.height.metres).toBe(3);
    expect(stored.saves).toHaveLength(0);
  });

  it('slide, then the top view: the height is kept once', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(5));
    act(() => view.result.current.moves.see('top'));
    await waitFor(() => expect(heights()).toEqual([{ metres: 5, setBy: 'person' }]));
    act(() => view.result.current.moves.see('3d'));
    expect(heights()).toHaveLength(1);
  });

  it('let go, then Undo at once: the saves go out in order', async () => {
    const { view } = await opened();
    act(() => view.result.current.moves.slideHeight(4.5));
    act(() => view.result.current.moves.keepHeight());
    act(() => view.result.current.moves.undo());
    await waitFor(() => expect(heights()).toEqual([{ metres: 4.5, setBy: 'person' }, null]));
  });
});

describe('a move made once reads the newest state', () => {
  it('moves taken before a change still act on the design after it', async () => {
    const { view } = await opened();
    const { slideHeight, keepHeight } = view.result.current.moves;
    act(() => view.result.current.moves.slideHeight(4));
    act(() => view.result.current.moves.keepHeight());
    await waitFor(() => expect(heights()).toHaveLength(1));
    act(() => slideHeight(7));
    act(() => keepHeight());
    await waitFor(() => expect(heights().at(-1)).toEqual({ metres: 7, setBy: 'person' }));
    expect(view.result.current.roofSheet?.height.metres).toBe(7);
  });

  it('the moves keep one identity while the design changes', async () => {
    const { view } = await opened();
    const before = view.result.current.moves;
    act(() => view.result.current.moves.slideHeight(4));
    act(() => view.result.current.moves.keepHeight());
    await waitFor(() => expect(heights()).toHaveLength(1));
    expect(view.result.current.moves).toBe(before);
  });
});

describe('a slide changes only what shows the height', () => {
  // The parts of the studio that do not show the height keep their very objects while a height
  // slides, so a part kept from rendering by its props renders only when what it shows changed.
  it('every field but the held ones stays the same object', async () => {
    const { view } = await opened();
    const before = view.result.current as unknown as Record<string, unknown>;
    for (const metres of [4, 4.5, 5]) act(() => view.result.current.moves.slideHeight(metres));
    const after = view.result.current as unknown as Record<string, unknown>;
    const held: readonly string[] = STUDIO_HELD_FIELDS;
    const moved = Object.keys(after).filter((name) => after[name] !== before[name]);
    expect(moved.filter((name) => !held.includes(name))).toEqual([]);
  });

  it('what shows the height follows it', async () => {
    const { view } = await opened();
    const before = view.result.current;
    act(() => view.result.current.moves.slideHeight(5));
    expect(view.result.current.heightHeld).toBe(true);
    expect(view.result.current.roofSheet).not.toBe(before.roofSheet);
    expect(view.result.current.scene).not.toBe(before.scene);
  });
});

describe('the steady studio', () => {
  async function steadyOpened() {
    origin.designs = [aDesign(1)];
    stored.document = { ...stored.document, roofs: [RECTANGLE], objects: [TANK] };
    const view = mountedOver(
      () => {
        const studio = useStudioScreen(designId(1), IN_FORMATS);
        return { studio, steady: useSteadyStudio(studio) };
      },
      undefined,
      strict,
    );
    await waitFor(() => expect(view.result.current.studio.document?.roofs).toHaveLength(1));
    await waitFor(() => expect(view.result.current.studio.editing.kind).toBe('editor'));
    act(() => view.result.current.studio.moves.see('3d'));
    act(() => view.result.current.studio.moves.openRoof(0));
    return view;
  }

  it('stays one object while a height slides', async () => {
    const view = await steadyOpened();
    const before = view.result.current.steady;
    for (const metres of [4, 4.5, 5])
      act(() => view.result.current.studio.moves.slideHeight(metres));
    expect(view.result.current.steady).toBe(before);
  });

  it('is new, with the new value, the moment a field in it changes', async () => {
    const view = await steadyOpened();
    const before = view.result.current.steady;
    act(() => view.result.current.studio.moves.see('top'));
    expect(view.result.current.steady).not.toBe(before);
    expect(view.result.current.steady.view).toBe('top');
  });
});
