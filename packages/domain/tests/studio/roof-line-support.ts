import { roofLineFinished } from '../../src/studio/roof-line-set';
import type { RoofLine } from '../../src/studio/roof-lines';
import { box, designOf, FACTS, p, roofOf } from './roof-meet-support';

/** Lines on a roof's tests: a 10 m by 6 m flat roof, and lines finished on it one by one. */

export const LATITUDE = 17;
export const line = (...points: [number, number][]): RoofLine => points.map(([e, n]) => p(e, n));
export const flat = () => designOf(roofOf('house', box(0, 0, 10, 6)));

export function finished(document = flat(), lines: readonly RoofLine[] = [line([0, 3], [10, 3])]) {
  let now = document;
  let loose: readonly RoofLine[] = [];
  for (const each of lines) {
    const done = roofLineFinished(now, 0, each, loose, FACTS, LATITUDE);
    if (done.kind === 'refused') throw new Error(done.refusal);
    loose = done.loose;
    if (done.kind === 'cut') now = done.document;
  }
  return { document: now, loose };
}
