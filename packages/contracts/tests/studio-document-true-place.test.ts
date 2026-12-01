import { describe, expect, it } from 'vitest';
import { studioDocumentSchema } from '../src';

/**
 * Whose each roof's straight-down place is (`truePlaceBy`), read one release before any studio
 * writes it (`CLAUDE.md` §8, expand then contract): a design that carries it reads back as sent; a
 * design from before it carries none; any other value is refused.
 */
const ID = '6f1e8c2a-0b7d-4c35-9a51-000000000001';
const base = { schemaVersion: 1, picture: null, drawnOn: null, roofs: [], pictureScale: 1 };

describe('truePlaceBy on the stored design', () => {
  it('a design from before it reads, with none', () => {
    const read = studioDocumentSchema.safeParse(base);
    expect(read.success).toBe(true);
    expect(read.success && read.data.truePlaceBy).toBeUndefined();
  });

  it.each(['system', 'person'] as const)(
    'a roof’s place set by the %s reads back as sent',
    (by) => {
      const read = studioDocumentSchema.safeParse({ ...base, truePlaceBy: { [ID]: by } });
      expect(read.success && read.data.truePlaceBy).toEqual({ [ID]: by });
    },
  );

  it.each([
    ['a setter it does not know', { [ID]: 'robot' }],
    ['a key that is no roof id', { roof: 'system' }],
  ])('%s is refused', (_why, truePlaceBy) => {
    expect(studioDocumentSchema.safeParse({ ...base, truePlaceBy }).success).toBe(false);
  });
});
