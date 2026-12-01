import { describe, expect, it } from 'vitest';
import { type ScreenBox, sunHoursShownOf } from '../../src/studio/sun-hour-marks';

/**
 * An hour mark gives way to a roof's label (`T-M05-002`, S2.2, rule S2): the roof's label always
 * shows; an hour mark that covers one is put away, and one that only touches it stays.
 */
const box = (left: number, top: number, width = 40, height = 20): ScreenBox => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});
const LABEL = box(100, 100, 80, 24);

describe('an hour mark and a roof’s label', () => {
  it.each([
    ['over the label: gives way', box(120, 110), false],
    ['one pixel into its corner: gives way', box(179, 123), false],
    ['touching its right side only: stays', box(180, 110), true],
    ['touching its foot only: stays', box(120, 124), true],
    ['clear of it: stays', box(300, 300), true],
  ])('%s', (_, hour, shown) => {
    expect(sunHoursShownOf([hour], [LABEL])).toEqual([shown]);
  });

  it('each mark is weighed on its own; no label, every mark shows', () => {
    const hours = [box(120, 110), box(300, 300)];
    expect(sunHoursShownOf(hours, [LABEL])).toEqual([false, true]);
    expect(sunHoursShownOf(hours, [])).toEqual([true, true]);
  });
});
