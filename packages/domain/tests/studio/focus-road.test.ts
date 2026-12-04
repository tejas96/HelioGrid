import { describe, expect, it } from 'vitest';
import { type FocusFacts, focusOf } from '../../src/studio/focus';

const FACTS: FocusFacts = {
  job: 'looking',
  view: 'top',
  phone: false,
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

describe('the Road view tool (T-M05-002, part i; board frame 1)', () => {
  it.each([
    ['in the top view, with a roof', {}, 'shown'],
    ['for a reader too: looking changes nothing', { canEdit: false }, 'shown'],
    ['while the photo stands beside the design on a desktop', { road: 'beside' }, 'shown'],
    ['with Roofs open on a desktop', { job: 'roofs' }, 'shown'],
    ['before a roof stands', { hasRoof: false }, 'hidden'],
    ['where the road view is not offered', { road: null }, 'hidden'],
    ['in the 3D view', { view: '3d' }, 'hidden'],
    ['in LiDAR', { view: '3d', lidar: true }, 'hidden'],
    ['while a roof is drawn', { job: 'drawing' }, 'hidden'],
    ['with Roofs open at a phone’s foot', { job: 'roofs', phone: true }, 'hidden'],
    [
      'beside the design on a phone: the photo’s own × closes it',
      { road: 'beside', phone: true },
      'hidden',
    ],
    ['in the big view: the photo’s own × closes it', { road: 'big' }, 'hidden'],
  ] as const)('%s: %s', (_name, facts, road) => {
    expect(partsOf(facts as Partial<FocusFacts>).road).toBe(road);
  });
});

describe('the street photo beside the design (board frame 2)', () => {
  it('leaves a desktop’s tools where they stand', () => {
    expect(partsOf({ road: 'beside' })).toEqual(partsOf({}));
  });

  it('has a phone’s foot alone: the foot’s tools step aside', () => {
    const parts = partsOf({ road: 'beside', phone: true });
    expect(parts).toMatchObject({
      pencil: 'hidden',
      roofs: 'hidden',
      layers: 'hidden',
      zoom: 'hidden',
      lidar: 'hidden',
      undo: 'hidden',
      redo: 'hidden',
      bottomBar: 'hidden',
      road: 'hidden',
    });
    // The head stays: the steps, the picture and the compass are not at the foot.
    expect(parts).toMatchObject({ stepSwitcher: 'shown', pictureChip: 'shown', compass: 'shown' });
  });

  it('gives the foot back when a job starts on a desktop', () => {
    expect(partsOf({ road: 'beside', job: 'drawing' })).toEqual({
      ...partsOf({ job: 'drawing' }),
    });
  });
});

describe('the street photo big (board frame 3)', () => {
  it.each([[false], [true]] as const)('sets every part of the studio aside (phone %s)', (phone) => {
    expect(partsOf({ road: 'big', phone })).toEqual({
      stepSwitcher: 'hidden',
      pictureChip: 'hidden',
      pencil: 'hidden',
      roofs: 'hidden',
      magnet: 'hidden',
      undo: 'hidden',
      redo: 'hidden',
      wipe: 'hidden',
      layers: 'hidden',
      closeThreeD: 'hidden',
      zoom: 'hidden',
      compass: 'hidden',
      otherHandles: 'hidden',
      lengthLabels: 'hidden',
      bottomBar: 'hidden',
      lidar: 'hidden',
      sun: 'hidden',
      road: 'hidden',
    });
  });

  it('brings the save mark back when saving needs the person', () => {
    expect(partsOf({ road: 'big', saveAsks: true }).stepSwitcher).toBe('mark');
  });
});
