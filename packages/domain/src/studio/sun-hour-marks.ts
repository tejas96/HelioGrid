/** A box on the screen, in CSS pixels: what the screen measured of a mark. */
export interface ScreenBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

const covers = (a: ScreenBox, b: ScreenBox) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Which of the sun's hour marks show (`T-M05-002`, S2.2, rule S2): a roof's label always shows, so
 * an hour mark that covers one gives way; one that only touches it stays. The screen measures,
 * this decides, in the marks' order.
 */
export function sunHoursShownOf(
  hours: readonly ScreenBox[],
  labels: readonly ScreenBox[],
): readonly boolean[] {
  return hours.map((hour) => !labels.some((label) => covers(hour, label)));
}
