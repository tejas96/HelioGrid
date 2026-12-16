import type { SteelSizeSaid } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { MarketFormat } from '@heliogrid/ui';

/**
 * How a size on the steel reads (`T-M05-005`, §9): in the reader's units and words, joined over the
 * equal sizes of its row. Steel lengths follow m or ft; a section's size and a bolt stay as named.
 */
export function sizeSayOf(
  words: StudioCanvasWords['steel']['marks'],
  format: MarketFormat,
  units: MeasurementSystem,
  phone: boolean,
) {
  const length = (metres: number) => format.steelLength(metres, units);
  const kg = (value: number) => format.withUnit(value, 'kg');
  return (said: SteelSizeSaid, count: number): string => {
    switch (said.kind) {
      case 'row':
        return words.row(said.legs, said.apartM > 0 ? length(said.apartM) : null, phone);
      case 'length':
        return count > 1 ? words.times(length(said.m), count) : length(said.m);
      case 'free':
        return words.free(length(said.m));
      case 'tilt':
        return words.tilt(format.number(Math.round(said.degrees)));
      case 'weight':
        return words.weight(kg(said.kg), count, said.on === 'block');
      case 'part':
        return words.named(said.part, said.section);
      case 'block':
        return words.block(said.mm.join(' × '), kg(said.kg));
      case 'bolts':
        return words.bolts(said.count, said.bolt);
      case 'clamp':
        return words.clamp(said.bolt);
    }
  };
}

/** Each side of a mark's words, in CSS pixels: what the placing rule adds to the text's width. */
const SIDE_PX = 8;

/**
 * A mark's width as the page draws its words, read once a text from the marks' own type (`font` on
 * the marks' layer), so a Hindi or a Marathi mark takes its true room.
 */
export function markWidthReader(layer: HTMLElement | null): (text: string) => number {
  const context = document.createElement('canvas').getContext('2d');
  const style = layer === null ? null : getComputedStyle(layer);
  if (context === null || style === null) return (text) => text.length * SIDE_PX + 2 * SIDE_PX;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const known = new Map<string, number>();
  return (text) => {
    const width = known.get(text) ?? Math.ceil(context.measureText(text).width) + 2 * SIDE_PX;
    known.set(text, width);
    return width;
  };
}
