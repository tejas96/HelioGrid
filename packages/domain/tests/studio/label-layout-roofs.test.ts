import { describe, expect, it } from 'vitest';
import { labelLayoutOf } from '../../src/studio/label-layout';
import { roofOf, xy } from './label-support';

describe('a length label never lies over another roof (L16)', () => {
  // Two roofs side by side, 12 px apart: the left roof's right-edge label would sit on the right roof.
  const LEFT = [xy(0, 0), xy(100, 0), xy(100, 100), xy(0, 100)];
  const RIGHT = [xy(112, 0), xy(212, 0), xy(212, 100), xy(112, 100)];

  it('a picture length over the next roof gives way; one clear of it shows', () => {
    const [left] = labelLayoutOf([roofOf(LEFT), roofOf(RIGHT)]);
    // Edge 1 runs down the left roof's right side, facing the right roof.
    expect(left?.[1]?.shown).toBe(false);
    expect(left?.[3]?.shown).toBe(true);
  });

  it('a stair room’s lengths over its own terrace still show', () => {
    const stair = [xy(20, 20), xy(60, 20), xy(60, 60), xy(20, 60)];
    const [, inner] = labelLayoutOf([roofOf(LEFT), roofOf(stair, { width: 20 })]);
    expect(inner?.every((label) => label.shown)).toBe(true);
  });

  it('a length always shown (being set) stays, over a roof or not', () => {
    const [left] = labelLayoutOf([roofOf(LEFT, { pinned: 1 }), roofOf(RIGHT)]);
    expect(left?.[1]?.shown).toBe(true);
  });
});
