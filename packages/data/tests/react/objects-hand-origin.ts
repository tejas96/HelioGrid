import type { StudioDocumentWire } from '@heliogrid/contracts';
import { IN_FORMATS } from '@heliogrid/domain';
import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { useStudioScreen } from '../../src/react/use-studio-screen';
import { stored } from './studio-document-origin';
import { aDesign, DESIGNS_ROLE, designId, mountedOver, origin } from './studio-origin';

/**
 * The Objects step's hand tests' one roof and one tank (`use-objects-hand.test.ts`,
 * `use-objects-rows.test.ts`): a 10 m by 8 m roof, and the step open with a tank placed and picked.
 */
export const ROOF: StudioDocumentWire['roofs'][number] = {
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
export const down = (east: number, north: number) => () => ({ east, north });

/** The step open with one tank placed at (4, 3) and picked. */
export async function withATank() {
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
