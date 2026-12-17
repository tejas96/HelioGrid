'use client';
import { type MeasurementSystem, type SteelCardNote, TALL_FRAME_M } from '@heliogrid/domain';
import type { NoteFigures, StudioCanvasWords } from '@heliogrid/i18n';
import { type MarketFormat, useFormat } from '@heliogrid/ui';

/**
 * A card note's figures in the reader's own format (`T-M05-005`), by the names its words read: a
 * block's kilos, the code's wind of a cyclone note, the height a tall frame stands over (`figure`); a
 * length the maker names (`m`), a bolt's depth and the most it may reach (`mm`, `most`), an anchor's
 * distance from the slab's edge and the least it keeps (`mm`, `least`). The card, the notes and the
 * engineer's list say them alike.
 */
export function noteFiguresOf(
  note: SteelCardNote,
  format: MarketFormat,
  units: MeasurementSystem,
): NoteFigures {
  if (note.kind === 'blocks') return { figure: format.withUnit(note.kg, 'kg') };
  if (note.kind === 'tall') return { figure: format.steelLength(TALL_FRAME_M, units) };
  if (note.kind === 'cyclones' && note.why.kind === 'wind')
    return { figure: format.withUnit(Math.round(note.why.kmh), 'km/h') };
  if (note.kind !== 'engineer' && note.kind !== 'said') return {};
  const { say } = note;
  if (say.kind === 'bolt_deep' || say.kind === 'anchor_deep')
    return { mm: format.withUnit(say.mm, 'mm'), most: format.withUnit(say.mostMm, 'mm') };
  if (say.kind === 'anchor_edge')
    return { mm: format.withUnit(say.mm, 'mm'), least: format.withUnit(say.leastMm, 'mm') };
  if (say.kind === 'end_no_room') return { m: format.steelLength(say.endM, units) };
  return 'm' in say ? { m: format.steelLength(say.m, units) } : {};
}

/** A note's line, its figures in the reader's own format. */
export function useNoteLine(words: StudioCanvasWords['steel'], units: MeasurementSystem) {
  const format = useFormat();
  return (note: SteelCardNote) => words.noteLine(note, noteFiguresOf(note, format, units));
}
