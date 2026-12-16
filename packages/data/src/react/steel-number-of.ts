import {
  rowNumberOf,
  type SetMetres,
  STEEL_ROW_NUMBER_RANGE,
  type SteelRowNumber,
  type StructureFoot,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelMade } from '@heliogrid/domain/studio-kernel';
import { rowEndsOf } from './steel-marks-of';
import type { SteelNumberView } from './steel-sizes-view';

/**
 * A row's number open at the foot (`T-M05-005`, §9, `M24`): what it stands at — a person's, else its
 * frame's — and the stretch of its slider. Only while the row's leg lines are not written down: a hand
 * that put its lines decides the spacing leg by leg.
 */

/** The slider's usual stretch, in metres (`M24`: "1.00 to 3.00 m"); typed, a reader's whole range. */
const SLIDE: Readonly<Record<SteelRowNumber, { readonly min: number; readonly max: number }>> = {
  span: { min: 1, max: 3 },
  end: { min: 0, max: 1 },
};

/** The steel row a table leads with, and its frame; `null` where the design has none of it. */
export function steelRowAt(document: StudioDocument | null, made: SteelMade | null, table: number) {
  const id = made?.rows[table]?.rows[0];
  const steel = document?.steel;
  const own = steel?.rows.find((row) => row.row === id);
  const frame = steel?.frames.find((one) => one.id === own?.frame);
  return own === undefined || frame === undefined ? null : { own, frame };
}

/** Whether a row's number may be set by itself: its hand writes no lines down. */
export const rowNumberFree = (
  document: StudioDocument | null,
  made: SteelMade | null,
  table: number,
): boolean => {
  const at = steelRowAt(document, made, table);
  return at !== null && at.own.hand?.lines === undefined;
};

/** The number open at the foot; `null` while none is. */
export function steelNumberOf(
  document: StudioDocument | null,
  made: SteelMade | null,
  foot: StructureFoot | null,
): SteelNumberView | null {
  if (foot?.kind !== 'number' || !rowNumberFree(document, made, foot.row)) return null;
  const at = steelRowAt(document, made, foot.row);
  if (at === null || made === null) return null;
  const { own, frame } = at;
  const set = rowNumberOf(own.hand, foot.number);
  const auto =
    foot.number === 'span'
      ? frame.spanM.metres
      : (frame.endM?.metres ?? rowEndsOf(made, foot.row)[0] ?? 0);
  const row = document?.panels?.rows.find((one) => one.id === own.row);
  return {
    table: foot.row,
    number: foot.number,
    panels: row === undefined ? 0 : row.across * row.up - row.out.length,
    ...steelLengthOf(foot.number, set, auto),
  };
}

/**
 * A row's number as a sheet holds it: what it stands at — a person's, else `auto` — who set it, what a
 * reader takes, and the slider's own ends.
 */
export function steelLengthOf(number: SteelRowNumber, set: SetMetres | undefined, auto: number) {
  const metres = set?.metres ?? auto;
  const range = STEEL_ROW_NUMBER_RANGE[number];
  const slide = SLIDE[number];
  return {
    metres,
    hand: set?.setBy === 'person',
    min: range.min,
    max: range.max,
    slideMin: Math.max(range.min, Math.min(slide.min, metres)),
    slideMax: Math.min(range.max, Math.max(slide.max, metres)),
  };
}
