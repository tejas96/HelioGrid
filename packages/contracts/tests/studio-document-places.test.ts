import { ROOFS_READ_MAX } from '@heliogrid/domain';
import { describe, expect, it } from 'vitest';
import { saveDocumentSchema, studioDocumentSchema } from '../src';

/**
 * Each roof's place per picture (RFC "Lines go with the picture"), read one release before any
 * studio writes it: a design that carries it reads back as sent, so a studio of this release saves
 * it as it found it; a design from before it carries none; a shift for a roof that is gone is kept
 * and ignored; anything else is refused.
 */
const ID = (n: number) => `6f1e8c2a-0b7d-4c35-9a51-${String(n).padStart(12, '0')}`;
const roofAt = (n: number) => ({
  id: ID(n),
  corners: [
    { east: 0, north: 0 },
    { east: 8, north: 0 },
    { east: 8, north: 8 },
  ],
  edges: ['traced', 'traced', 'traced'],
  tracedOn: 'sky',
  height: null,
});
const withRoofs = (...roofs: unknown[]) => ({
  schemaVersion: 1,
  picture: null,
  drawnOn: null,
  pictureScale: 1,
  roofs,
});
const reads = (document: unknown) => studioDocumentSchema.safeParse(document).success;

describe('each roof’s place per picture, on the wire (RFC "Lines go with the picture")', () => {
  const placed = {
    ...withRoofs(roofAt(1), roofAt(2)),
    linesOf: 'straight_down',
    shiftBy: { sky: { [ID(1)]: { east: 1.25, north: -0.5 } }, own: {} },
  };

  it('reads back as sent, so a studio of this release saves it as it found it', () => {
    expect(studioDocumentSchema.parse(placed)).toEqual(placed);
    const body = { baseVersion: 3, document: placed, opening: ID(9) };
    expect(saveDocumentSchema.parse(body).document).toEqual(placed);
  });

  it('a design saved before places per picture reads with neither', () => {
    const keys = Object.keys(studioDocumentSchema.parse(withRoofs(roofAt(1))));
    expect(keys).not.toContain('linesOf');
    expect(keys).not.toContain('shiftBy');
  });

  it('keeps a shift for a roof that is gone: the studio ignores it', () => {
    expect(reads({ ...placed, shiftBy: { sky: { [ID(7)]: { east: 1, north: 1 } } } })).toBe(true);
  });

  it.each([
    ['No picture keeps no places', { linesOf: 'none' }],
    ['a picture it does not know', { shiftBy: { satellite: {} } }],
    ['a roof named by no id', { shiftBy: { sky: { roof1: { east: 0, north: 0 } } } }],
    ['a shift past the site’s reach', { shiftBy: { sky: { [ID(1)]: { east: 1e9, north: 0 } } } }],
    ['a shift with a third axis', { shiftBy: { sky: { [ID(1)]: { east: 0, north: 0, up: 1 } } } }],
  ])('refuses %s', (_, fields) => {
    expect(reads({ ...withRoofs(roofAt(1)), ...fields })).toBe(false);
  });

  it('refuses a picture holding more shifts than a design keeps roofs', () => {
    const many = Object.fromEntries(
      Array.from({ length: ROOFS_READ_MAX + 1 }, (_, n) => [ID(n), { east: 0, north: 0 }]),
    );
    expect(reads({ ...withRoofs(roofAt(1)), shiftBy: { sky: many } })).toBe(false);
  });
});
