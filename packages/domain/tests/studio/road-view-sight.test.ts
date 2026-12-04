import { describe, expect, it } from 'vitest';
import { roadDrawnAt, roadSightBox } from '../../src/studio/road-view';

describe('the house and the photo’s camera as the design draws them (board frame 20)', () => {
  /** A 10 × 6 m roof whose south-west corner is the origin. */
  const ROOF = [
    { east: 0, north: 0 },
    { east: 10, north: 0 },
    { east: 10, north: 6 },
    { east: 0, north: 6 },
  ];
  const NO_SHIFT = { east: 0, north: 0 };

  it.each([
    [
      'a photo on the north street: the box reaches north to it',
      { east: 5, north: 20 },
      { west: 0, east: 10, south: 0, north: 20 },
    ],
    [
      'a photo south-west: the box reaches both ways',
      { east: -8, north: -12 },
      { west: -8, east: 10, south: -12, north: 6 },
    ],
    [
      'a photo over the roof: the roof’s own box',
      { east: 4, north: 3 },
      { west: 0, east: 10, south: 0, north: 6 },
    ],
  ] as const)('%s', (_name, photo, box) => {
    expect(roadSightBox([ROOF], photo, NO_SHIFT)).toEqual(box);
  });

  it('stands where the design draws the house: moved back by the drawn shift', () => {
    const shift = { east: 1, north: -2 };
    expect(roadSightBox([ROOF], { east: 5, north: 20 }, shift)).toEqual({
      west: -1,
      east: 9,
      south: 2,
      north: 22,
    });
    expect(roadDrawnAt({ east: 5, north: 20 }, shift)).toEqual({ east: 4, north: 22 });
  });

  it('holds nothing with no roof', () => {
    expect(roadSightBox([], { east: 5, north: 20 }, NO_SHIFT)).toBeNull();
    expect(roadSightBox([[]], { east: 5, north: 20 }, NO_SHIFT)).toBeNull();
  });
});
