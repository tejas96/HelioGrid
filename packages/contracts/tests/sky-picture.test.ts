import { describe, expect, it } from 'vitest';
import { skyPictureSchema } from '../src';

/**
 * The sky picture's surround sharpness is new on the wire. An app outlives a release of the api, so
 * an answer with it and an answer from an api older than it both read.
 */
const piece = { image: 'data:image/jpeg;base64,AA==', west: -45, south: -45, east: 45, north: 45 };
const wide = { ...piece, west: -91, south: -91, east: 91, north: 91 };
const picture = {
  kind: 'picture',
  source: 'google',
  credit: 'Imagery © Google',
  metresPerPixel: 0.07,
  takenOn: null,
  pieces: [piece],
} as const;

describe('the sky picture on the wire', () => {
  it('reads a sharp centre with its surround and the surround sharpness', () => {
    const read = skyPictureSchema.parse({ ...picture, around: [wide], aroundMetresPerPixel: 0.14 });
    expect(read).toMatchObject({ around: [wide], aroundMetresPerPixel: 0.14 });
  });

  it('reads an answer from an api older than the surround sharpness', () => {
    const read = skyPictureSchema.parse({ ...picture, around: [] });
    expect(read).not.toHaveProperty('aroundMetresPerPixel');
  });

  it('refuses a surround sharpness that is not a positive number', () => {
    expect(() => skyPictureSchema.parse({ ...picture, aroundMetresPerPixel: 0 })).toThrow();
  });
});
