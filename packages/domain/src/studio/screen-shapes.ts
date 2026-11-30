/** A point on the screen, in CSS pixels, y down. */
export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** Whether a point lies inside a polygon (even-odd). */
export function inside(point: ScreenPoint, corners: readonly ScreenPoint[]): boolean {
  let within = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i] as ScreenPoint;
    const b = corners[j] as ScreenPoint;
    if (a.y > point.y !== b.y > point.y) {
      const crossX = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
      if (point.x < crossX) within = !within;
    }
  }
  return within;
}

/** Whether a label's box lies over a roof: a corner of either inside the other. */
export function overRoof(box: readonly ScreenPoint[], corners: readonly ScreenPoint[]): boolean {
  return box.some((point) => inside(point, corners)) || corners.some((point) => inside(point, box));
}

/** Whether a roof stands within another (a stair room on its terrace): its labels lie over it. */
export function standsWithin(roof: readonly ScreenPoint[], other: readonly ScreenPoint[]): boolean {
  const middle = {
    x: roof.reduce((sum, point) => sum + point.x, 0) / Math.max(1, roof.length),
    y: roof.reduce((sum, point) => sum + point.y, 0) / Math.max(1, roof.length),
  };
  return inside(middle, other);
}
