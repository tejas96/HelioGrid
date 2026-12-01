import type { RoofEdgeTrust } from '../../src/studio/document';
import type { LabelAsk, RoofLabelAsk, ScreenPoint } from '../../src/studio/label-layout';

export const HEIGHT = 20;
export const xy = (x: number, y: number): ScreenPoint => ({ x, y });

/** A roof on the screen with every edge labelled, `width` wide unless one is given. */
export function roofOf(
  corners: ScreenPoint[],
  options: { width?: number; trusts?: RoofEdgeTrust[]; pinned?: number; level?: number } = {},
): RoofLabelAsk {
  const labels: LabelAsk[] = corners.map((from, i) => ({
    from,
    to: corners[(i + 1) % corners.length] as ScreenPoint,
    trust: options.trusts?.[i] ?? 'traced',
    width: options.width ?? 60,
    height: HEIGHT,
    pinned: options.pinned === i,
    level: options.level === i,
  }));
  return { corners, labels };
}
