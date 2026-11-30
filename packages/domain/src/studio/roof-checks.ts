import type { Roof } from './document';
import { roofKindOf } from './roof-kind';
import type { RoofCheck } from './roof-list';
import type { RoofSheetRows } from './roof-sheet-rows';

/** The rows that may wait, as one rule reads them (`roofChecksOf`). */
export interface WaitingRows {
  readonly roof: Roof;
  readonly kind: RoofSheetRows['kind'];
  readonly material: boolean;
  readonly slope: { readonly waits: boolean } | null;
  readonly parapet: { readonly waits: boolean } | null;
  readonly crossings: number;
}

/** Why a roof waits, from its rows: the one rule the list and the sheet share. */
export function checksOf(rows: WaitingRows): RoofCheck[] {
  const kind = roofKindOf(rows.roof);
  // A roof on the ground has no kind row: a kind the studio guessed for it waits all the same.
  const guessed = kind !== 'building' && rows.roof.kind?.setBy !== 'person';
  const checks: [RoofCheck, boolean][] = [
    ['kind', rows.kind?.waits ?? guessed],
    ['material', rows.material],
    ['slope', rows.slope?.waits === true],
    ['parapet', rows.parapet?.waits === true],
    ['crossing', rows.crossings > 0],
  ];
  return checks.flatMap(([check, waits]) => (waits ? [check] : []));
}
