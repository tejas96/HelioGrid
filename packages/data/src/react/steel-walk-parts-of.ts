import { WALK_PART_NAMES, WALK_PART_UNITS } from '@heliogrid/domain';
import type { SteelWalkParts } from './steel-views-view';
import type { WalkCounted } from './steel-walks-view';

/**
 * Each walkway's own parts as Parts lists them: only what it has, in the order a yard reads them; its
 * screws into the sheet's crests by their size (`screw`, as the steel's own are).
 */
export function steelWalkPartsOf(
  walks: readonly WalkCounted[],
  screw: string,
): readonly SteelWalkParts[] {
  return walks.map(({ number, count }) => ({
    number,
    lines: WALK_PART_NAMES.filter((part) => count[part] > 0).map((part) => ({
      part,
      count: count[part],
      unit: WALK_PART_UNITS[part],
      size: part === 'screws' ? screw : null,
    })),
  }));
}
