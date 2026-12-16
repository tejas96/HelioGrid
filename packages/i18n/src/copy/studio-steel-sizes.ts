import type { TranslatedText } from '@heliogrid/contracts';
import type { LegEnd, SteelRowNumber } from '@heliogrid/domain';
import type { Translator } from '../runtime';

type T = Translator['t'];

/**
 * The sizes on the steel and a picked part (`T-M05-005`, §9, `M03`–`M06`, `M24`): each mark one short
 * line with its number in it. A section's name (C 70 × 40 × 15 × 2.0), a bolt's (M12), mm and kg are
 * never translated; never a word that says strong, safe, enough or passed.
 */
const MARK = {
  row: /*i18n*/ { id: '{legs, plural, one {# leg} other {# legs}}, {apart} apart' },
  rowShort: /*i18n*/ { id: '{apart} apart' },
  rowLegs: /*i18n*/ { id: '{legs, plural, one {# leg} other {# legs}}' },
  free: /*i18n*/ { id: '{length} free' },
  times: /*i18n*/ { id: '{size} × {count}' },
  tilt: /*i18n*/ { id: '{degrees}°' },
  onBlock: /*i18n*/ { id: '{kg} on this block' },
  onBlocks: /*i18n*/ { id: '{kg} on each of {count} blocks' },
  onFoot: /*i18n*/ { id: '{kg} on this foot' },
  onFeet: /*i18n*/ { id: '{kg} on each of {count} feet' },
  named: /*i18n*/ { id: '{part} {section}' },
  block: /*i18n*/ { id: 'Block {size}, its own {kg}' },
  bolts: /*i18n*/ { id: '{count, plural, one {# bolt {bolt}} other {# bolts {bolt}}}' },
  clamp: /*i18n*/ { id: 'Clamp, {bolt}' },
  change: /*i18n*/ { id: '{size}: change it' },
  show: /*i18n*/ { id: '{size}: show the part' },
} as const;

/** A bar by the maker's name of its kind; a name a later maker brings is a plain part. */
const PART: Readonly<Record<string, { id: string }>> = {
  leg: /*i18n*/ { id: 'Leg' },
  rafter: /*i18n*/ { id: 'Rafter' },
  purlin: /*i18n*/ { id: 'Purlin' },
  long: /*i18n*/ { id: 'Long bar' },
  rail: /*i18n*/ { id: 'Rail' },
  brace: /*i18n*/ { id: 'Brace' },
  cross: /*i18n*/ { id: 'Cross brace' },
  knee: /*i18n*/ { id: 'Knee brace' },
  beam: /*i18n*/ { id: 'Beam' },
  base: /*i18n*/ { id: 'Base bar' },
  rod: /*i18n*/ { id: 'Sag rod' },
  shield: /*i18n*/ { id: 'Wind shield' },
  roof_rail: /*i18n*/ { id: 'Roof rail' },
  short_rail: /*i18n*/ { id: 'Short rail' },
  under_rail: /*i18n*/ { id: 'Rail under' },
  cable: /*i18n*/ { id: 'Cable' },
  post: /*i18n*/ { id: 'Post' },
};
const LEG_AT: Readonly<Record<LegEnd, { id: string }>> = {
  front: /*i18n*/ { id: 'Front leg' },
  middle: /*i18n*/ { id: 'Middle leg' },
  back: /*i18n*/ { id: 'Back leg' },
  top: /*i18n*/ { id: 'Top leg' },
};
/** A small part a size names: its foot, its bolts, a clamp. */
const SPOT: Readonly<Record<string, { id: string }>> = {
  block: /*i18n*/ { id: 'Block' },
  plate: /*i18n*/ { id: 'Plate' },
  cap: /*i18n*/ { id: 'Column cap' },
  mat: /*i18n*/ { id: 'Mat' },
  bolt: /*i18n*/ { id: 'Bolts' },
  anchor: /*i18n*/ { id: 'Anchor' },
  mid: /*i18n*/ { id: 'Middle clamp' },
  end: /*i18n*/ { id: 'End clamp' },
};
const OTHER = {
  part: /*i18n*/ { id: 'Part' },
  partSaid: /*i18n*/ { id: '{section}, {length}' },
} as const;

const NUMBER: Readonly<Record<SteelRowNumber, { id: string }>> = {
  span: /*i18n*/ { id: 'Legs apart, at most' },
  end: /*i18n*/ { id: 'Ends past the last leg' },
};
const TYPED = {
  panels: /*i18n*/ {
    id: '{count, plural, one {# panel in this row} other {# panels in this row}}',
  },
  range: /*i18n*/ { id: 'From {min} to {max}. Enter sets it, Esc takes it back.' },
  rangeShort: /*i18n*/ { id: '{min} to {max}' },
  auto: /*i18n*/ { id: 'Back to automatic' },
  notLength: /*i18n*/ { id: 'Type a length from {min} to {max}' },
  feet: /*i18n*/ { id: 'Feet mark' },
  inches: /*i18n*/ { id: 'Inches mark' },
} as const;

/** The words of the sizes on the steel, one group of the Structure step's (`studioSteelWords`). */
export function studioSteelSizesWords(t: T) {
  const partOf = (part: string | null, end: LegEnd | null): TranslatedText => {
    if (part === 'leg' && end !== null) return t(LEG_AT[end]);
    const own = part === null ? undefined : PART[part];
    return t(own ?? OTHER.part);
  };
  return {
    /** From far: "6 legs, 1.96 m apart"; on a phone "1.96 m apart". `apart` already in its unit. */
    row: (legs: number, apart: string | null, short: boolean): TranslatedText => {
      if (apart === null) return t(MARK.rowLegs, { legs });
      return short ? t(MARK.rowShort, { apart }) : t(MARK.row, { legs, apart });
    },
    free: (length: string) => t(MARK.free, { length }),
    /** "0.82 m × 4": equal sizes of one row, counted over the whole row. */
    times: (size: string, count: number) => t(MARK.times, { size, count }),
    tilt: (degrees: string) => t(MARK.tilt, { degrees }),
    /** "36 kg on each of 2 blocks"; `kg` already in its unit. */
    weight: (kg: string, count: number, block: boolean): TranslatedText => {
      if (count > 1) return t(block ? MARK.onBlocks : MARK.onFeet, { kg, count });
      return t(block ? MARK.onBlock : MARK.onFoot, { kg });
    },
    /** "Leg C 70 × 40 × 15 × 2.0". */
    named: (part: string, section: string) => t(MARK.named, { part: partOf(part, null), section }),
    block: (size: string, kg: string) => t(MARK.block, { size, kg }),
    bolts: (count: number, bolt: string) => t(MARK.bolts, { count, bolt }),
    clamp: (bolt: string) => t(MARK.clamp, { bolt }),
    /** What a mark says to a screen reader: what a press on it does. */
    change: (size: string) => t(MARK.change, { size }),
    show: (size: string) => t(MARK.show, { size }),
    /** A picked part's name: "Front leg", "Purlin", "Block". */
    part: partOf,
    spot: (spot: string | null): TranslatedText => {
      const own = spot === null ? undefined : SPOT[spot];
      return t(own ?? OTHER.part);
    },
    /** "C 70 × 40 × 15 × 2.0, 0.55 m". */
    partSaid: (section: string, length: string) => t(OTHER.partSaid, { section, length }),
    number: (number: SteelRowNumber) => t(NUMBER[number]),
    panels: (count: number) => t(TYPED.panels, { count }),
    range: (min: string, max: string, short: boolean) =>
      t(short ? TYPED.rangeShort : TYPED.range, { min, max }),
    auto: t(TYPED.auto),
    notLength: (min: string, max: string) => t(TYPED.notLength, { min, max }),
    feet: t(TYPED.feet),
    inches: t(TYPED.inches),
  };
}
