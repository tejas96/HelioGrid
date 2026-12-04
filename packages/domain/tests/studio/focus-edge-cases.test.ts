import { describe, expect, it } from 'vitest';
import { type FocusFacts, focusOf } from '../../src/studio/focus';

const FACTS: FocusFacts = {
  job: 'looking',
  view: 'top',
  phone: true,
  canEdit: true,
  hasRoof: true,
  slots: { undo: true, redo: true },
  lidar: false,
  sunOpen: false,
  sunHeld: false,
  lidarFoot: false,
  road: 'closed',
  saveAsks: false,
};
const partsOf = (facts: Partial<FocusFacts>) => focusOf({ ...FACTS, ...facts });

describe('focus mode: the edge cases', () => {
  it.each([
    [
      'a save that needs the person while drawing shows its mark alone',
      { job: 'drawing', saveAsks: true },
      'mark',
    ],
    ['a roof sheet in 3D keeps the mark, saved or not', { job: 'sheet', view: '3d' }, 'mark'],
    [
      'a save that needs the person while looking keeps the whole pill',
      { saveAsks: true },
      'shown',
    ],
    ['saving is fine: the pill steps aside', { job: 'drawing' }, 'hidden'],
  ] as const)('%s', (_why, facts, stepSwitcher) => {
    expect(partsOf(facts).stepSwitcher).toBe(stepSwitcher);
  });

  it('a reader never enters a job and holds no edit control', () => {
    const reader = partsOf({ job: 'drawing', canEdit: false });
    expect(reader).toMatchObject({
      stepSwitcher: 'shown',
      magnet: 'hidden',
      wipe: 'hidden',
      undo: 'hidden',
      redo: 'hidden',
      otherHandles: 'hidden',
      bottomBar: 'main',
    });
  });

  it.each([
    ['with a roof it opens Roofs', true, 'shown'],
    ['with no roof there is nothing to open', false, 'hidden'],
  ] as const)('a reader’s Roofs: %s; they never draw', (_why, hasRoof, roofs) => {
    expect(partsOf({ canEdit: false, hasRoof })).toMatchObject({ roofs, pencil: 'hidden' });
  });

  it.each([
    ['with no roof, Roofs has nothing to open: only the pencil', false, 'hidden'],
    ['once a roof stands, Roofs comes beside the pencil', true, 'shown'],
  ] as const)('an editor: %s', (_why, hasRoof, roofs) => {
    expect(partsOf({ hasRoof })).toMatchObject({ roofs, pencil: 'shown' });
    expect(partsOf({ hasRoof, view: '3d' })).toMatchObject({ roofs, pencil: 'hidden' });
  });

  it('looking in 3D on a phone keeps only what the 3D view uses', () => {
    expect(partsOf({ view: '3d' })).toEqual({
      ...partsOf({}),
      magnet: 'hidden',
      compass: 'shown',
      otherHandles: 'hidden',
      lengthLabels: 'hidden',
      stepSwitcher: 'mark',
      pictureChip: 'hidden',
      pencil: 'hidden',
      layers: 'menu',
      closeThreeD: 'shown',
      sceneSun: 'shown',
    });
  });

  it('3D: no pencil and no 2D switch — a × at the head closes it; the View menu stays', () => {
    expect(partsOf({ view: '3d' })).toMatchObject({
      pencil: 'hidden',
      layers: 'menu',
      closeThreeD: 'shown',
      sun: 'shown',
      // The road view lives in 3D too (board frame 20).
      road: 'shown',
    });
    expect(partsOf({ view: 'top' })).toMatchObject({ layers: 'shown', closeThreeD: 'hidden' });
    // LiDAR's own × closes LiDAR; a job holding the screen keeps the × away.
    expect(partsOf({ view: '3d', lidar: true }).closeThreeD).toBe('hidden');
    expect(partsOf({ view: '3d', job: 'sheet' }).closeThreeD).toBe('hidden');
  });

  it.each([
    ['desktop', false],
    ['phone', true],
  ])(
    '3D with every roof gone (%s): its × stays, the only way back to the top view',
    (_size, phone) => {
      expect(partsOf({ view: '3d', hasRoof: false, phone })).toMatchObject({
        layers: 'menu',
        closeThreeD: 'shown',
      });
    },
  );

  it('a reader’s Roofs on a phone takes the tools’ and the bar’s place, as an editor’s does', () => {
    expect(partsOf({ job: 'roofs', canEdit: false, phone: true })).toMatchObject({
      pencil: 'hidden',
      layers: 'hidden',
      bottomBar: 'hidden',
    });
  });
});
