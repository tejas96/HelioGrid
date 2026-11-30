import type { RoofStepState } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { footHolderOf, lidarAboveSun, type StudioOpenFacts } from '../../src/react/studio-on-top';

const IDLE: RoofStepState = { kind: 'idle', roof: null, picked: null, said: null };
const NONE: StudioOpenFacts = {
  lineUp: 'closed',
  lidar: 'off',
  panel: 'none',
  picturesOpen: false,
  viewOpen: false,
  sheetOpen: false,
  sun: 'closed',
  stairsPlacing: false,
  ownPicture: 'none',
  step: IDLE,
};

/** The foot is held in the one order the way back closes in (`T-M05-002`). */
describe('footHolderOf', () => {
  it.each([
    // what is open → who holds the foot, LiDAR's notes above the sun bar
    ['nothing', {}, 'bar', false],
    ['the line-up sheet', { lineUp: 'sheet', sun: 'bar' }, 'lineup', false],
    ['Match a corner: the bar’s note', { lineUp: 'match' }, 'bar', false],
    ['LiDAR’s Move, over the sun bar', { lidar: 'move', sun: 'bar' }, 'move', false],
    ['the picker, over a sheet', { panel: 'picker', sheetOpen: true }, 'picker', false],
    ['Roofs, over the sun bar', { panel: 'roofs', sun: 'bar' }, 'roofs', false],
    ['a roof’s sheet, over the sun bar', { sheetOpen: true, sun: 'bar' }, 'sheet', false],
    ['the sun chart: the bar stays under it', { sun: 'chart' }, 'sun', false],
    [
      'LiDAR with no scan yet, with the sun: its notes above the bar',
      { lidar: 'on', sun: 'bar' },
      'sun',
      true,
    ],
    ['LiDAR alone', { lidar: 'on' }, 'lidar', false],
    ['the menus hold no foot', { picturesOpen: true, viewOpen: true }, 'bar', false],
  ] as const)('%s', (_why, open, holder, above) => {
    const facts = { ...NONE, ...open };
    expect(footHolderOf(facts)).toBe(holder);
    expect(lidarAboveSun(facts)).toBe(above);
  });
});
