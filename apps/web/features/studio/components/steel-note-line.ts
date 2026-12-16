'use client';
import { type MeasurementSystem, type SteelCardNote, TALL_FRAME_M } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { type MarketFormat, useFormat } from '@heliogrid/ui';

/**
 * A card note's one figure in the reader's own format (`T-M05-005`): a block's kilos, the code's wind
 * of a cyclone note, the height a tall frame stands over in the reader's m or ft; `''` for a note that
 * says none. The card, the notes and the engineer's list say it alike.
 */
export function noteFigureOf(
  note: SteelCardNote,
  format: MarketFormat,
  units: MeasurementSystem,
): string {
  if (note.kind === 'blocks') return format.withUnit(note.kg, 'kg');
  if (note.kind === 'tall') return format.steelLength(TALL_FRAME_M, units);
  if (note.kind === 'cyclones' && note.why.kind === 'wind')
    return format.withUnit(Math.round(note.why.kmh), 'km/h');
  return '';
}

/** A note's line, its figure in the reader's own format. */
export function useNoteLine(words: StudioCanvasWords['steel'], units: MeasurementSystem) {
  const format = useFormat();
  return (note: SteelCardNote) => words.noteLine(note, noteFigureOf(note, format, units));
}
