import type { RoofStepState } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { footHolderOf, type StudioOpenFacts } from '../../src/react/studio-on-top';

const IDLE: RoofStepState = { kind: 'idle', roof: null, picked: null, said: null };
const NONE: StudioOpenFacts = {
  lineUp: 'closed',
  lidar: 'off',
  card: 'none',
  panel: 'none',
  picturesOpen: false,
  viewOpen: false,
  sheetOpen: false,
  sun: 'closed',
  sunHeld: false,
  sunCalendar: false,
  stairsPlacing: false,
  ownPicture: 'none',
  step: IDLE,
};

/** The foot is held in the one order the way back closes in (`T-M05-002`). */
describe('footHolderOf', () => {
  it.each([
    // what is open → who holds the foot
    ['nothing', {}, 'bar'],
    ['the line-up sheet', { lineUp: 'sheet', sun: 'bar' }, 'lineup'],
    ['Match a corner: the bar’s note', { lineUp: 'match' }, 'bar'],
    [
      'a roof’s sheet in LiDAR, over the sun bar',
      { lidar: 'on', sheetOpen: true, sun: 'bar' },
      'sheet',
    ],
    ['the picker, over a sheet', { panel: 'picker', sheetOpen: true }, 'picker'],
    ['Roofs, over the sun bar', { panel: 'roofs', sun: 'bar' }, 'roofs'],
    ['a roof’s sheet, over the sun bar', { sheetOpen: true, sun: 'bar' }, 'sheet'],
    ['the sun chart: the bar stays under it', { sun: 'chart' }, 'sun'],
    [
      'the calendar over the strip: the strip stays under it',
      { sun: 'bar', sunCalendar: true },
      'sun',
    ],
    [
      'LiDAR with no scan yet, with the sun: the sun bar holds the foot, its notes go above it',
      { lidar: 'on', sun: 'bar' },
      'sun',
    ],
    ['LiDAR alone', { lidar: 'on' }, 'lidar'],
    [
      'the LiDAR card at a phone’s foot: it takes the time bar’s place (R9)',
      { lidar: 'on', card: 'foot', sun: 'bar' },
      'card',
    ],
    [
      'the LiDAR card on a wide screen holds no foot',
      { lidar: 'on', card: 'side', sun: 'bar' },
      'sun',
    ],
    [
      'a roof’s sheet over the card at the foot',
      { lidar: 'on', card: 'foot', sheetOpen: true, sun: 'bar' },
      'sheet',
    ],
    ['the menus hold no foot', { picturesOpen: true, viewOpen: true }, 'bar'],
  ] as const)('%s', (_why, open, holder) => {
    expect(footHolderOf({ ...NONE, ...open })).toBe(holder);
  });
});
