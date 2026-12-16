import {
  rowNumberOf,
  type SetMetres,
  STEEL_ROW_NUMBER_RANGE,
  type SteelRange,
  type SteelRowNumber,
  type StructureFoot,
  type StudioDocument,
} from '@heliogrid/domain';
import type { SteelMade } from '@heliogrid/domain/studio-kernel';
import { rowEndsOf } from './steel-marks-of';
import type { SteelLengthView, SteelNumberView } from './steel-sizes-view';

/**
 * A row's number open at the foot (`T-M05-005`): what it stands at — a person's, else its
 * frame's — the stretch of its slider and what may be typed. Only while the row's leg lines are not
 * written down: a hand that put its lines decides the spacing leg by leg.
 */

/** A row number's slider, in metres: the usual stretch, shorter than what may be typed. */
const SLIDE: Readonly<Record<SteelRowNumber, SteelRange>> = {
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
 * A length as a sheet holds it: the slider runs the usual stretch, widened to hold the length now,
 * inside what a reader takes; the box takes all a reader takes, so a length past the slider's end is
 * typed, never refused.
 */
export function steelLengthIn(
  metres: number,
  hand: boolean,
  reader: SteelRange,
  usual: SteelRange,
): SteelLengthView {
  return {
    metres,
    hand,
    min: Math.max(reader.min, Math.min(usual.min, metres)),
    max: Math.min(reader.max, Math.max(usual.max, metres)),
    typed: reader,
  };
}

/** A row's number as a sheet holds it: what it stands at — a person's, else `auto` — and who set it. */
export const steelLengthOf = (
  number: SteelRowNumber,
  set: SetMetres | undefined,
  auto: number,
): SteelLengthView =>
  steelLengthIn(
    set?.metres ?? auto,
    set?.setBy === 'person',
    STEEL_ROW_NUMBER_RANGE[number],
    SLIDE[number],
  );
