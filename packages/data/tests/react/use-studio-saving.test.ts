// @vitest-environment happy-dom

import type { StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { answerSaves, savesWaiting, stored } from './studio-document-origin';
import { aDesign, designId, mountedOver, origin } from './studio-origin';

/**
 * Saving never loses work silently (`T-M05-002`, A5): a save in flight is unsent work for the leave
 * ask; a failed first ask for the turn to edit is asked again soon; and a studio closed with a save
 * that did not land hands the turn back.
 */
const RECTANGLE: StudioDocumentWire['roofs'][number] = {
  id: '01a50000-0000-7000-8000-000000000931',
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

async function opened() {
  origin.designs = [aDesign(1)];
  stored.document = { ...stored.document, roofs: [RECTANGLE] };
  const view = mountedOver(() => useStudioScreen(designId(1), IN_FORMATS));
  await waitFor(() => expect(view.result.current.editing.kind).toBe('editor'), { timeout: 4000 });
  return view;
}

function heightKept(view: Awaited<ReturnType<typeof opened>>) {
  act(() => view.result.current.moves.see('3d'));
  act(() => view.result.current.moves.openRoof(0));
  act(() => view.result.current.moves.slideHeight(4.5));
  act(() => view.result.current.moves.keepHeight());
}

describe('whose place each roof is, read one release before it is written (A11)', () => {
  it('a design that records it is saved with it as found', async () => {
    stored.document = { ...stored.document, truePlaceBy: { [RECTANGLE.id]: 'person' } };
    const view = await opened();
    heightKept(view);
    await waitFor(() => expect(stored.saves).toHaveLength(1));
    expect(stored.saves[0]?.truePlaceBy).toEqual({ [RECTANGLE.id]: 'person' });
  });
});

describe('saving never loses work silently', () => {
  it('counts a save in flight as unsent, until it lands', async () => {
    stored.savesHeld = true;
    const view = await opened();
    heightKept(view);
    await waitFor(() => expect(view.result.current.saving.kind).toBe('saving'));
    expect(view.result.current.unsent).toBe(true);
    await waitFor(() => expect(savesWaiting()).toBe(1));
    answerSaves();
    await waitFor(() => expect(view.result.current.saving.kind).toBe('saved'));
    expect(view.result.current.unsent).toBe(false);
  });

  it('asks again for the turn to edit soon after the first ask fails', async () => {
    stored.turnFailsFirst = 1;
    const view = await opened();
    expect(view.result.current.editing.kind).toBe('editor');
    expect(stored.turnAsks.filter((method) => method !== 'DELETE')).toHaveLength(2);
  }, 8000);

  it('hands the turn back when the studio closes with a save that did not land', async () => {
    stored.savesFail = true;
    const view = await opened();
    heightKept(view);
    await waitFor(() => expect(view.result.current.saving.kind).toBe('failed'));
    const before = stored.turnAsks.length;
    view.unmount();
    await waitFor(() => expect(stored.turnAsks.slice(before)).toContain('DELETE'), {
      timeout: 4000,
    });
  }, 8000);
});
