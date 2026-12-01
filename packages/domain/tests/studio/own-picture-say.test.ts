import { describe, expect, it } from 'vitest';
import { OWN_PICTURE_SAYS, ownPictureSayWaits } from '../../src/studio/own-picture';

/**
 * Your picture's foot lines (plan §7.4 row 10): a line that says to draw with the pencil waits for
 * the pencil; every other line reports what an act did, and goes by itself.
 */
describe('ownPictureSayWaits', () => {
  it.each(
    OWN_PICTURE_SAYS.map(
      (say) => [say, say === 'tap_outline' || say === 'drone_in_place'] as const,
    ),
  )('%s waits: %s', (say, waits) => {
    expect(ownPictureSayWaits(say)).toBe(waits);
  });
});
