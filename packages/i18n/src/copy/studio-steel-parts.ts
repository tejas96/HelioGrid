import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelPartGroup, SteelPartName } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { STRUCTURE_DISCLAIMER } from './structure-disclaimer';

type T = Translator['t'];

/**
 * Parts in the Structure step (`T-M05-005`, `P01`, `P03`, `E35`): every part of the steel by its group,
 * the kilos, the whole bars to buy and their price for a reader who may see it. A section's name, mm,
 * kg and a bolt's size are never translated; nothing says strong, safe or enough.
 */

const GROUP: Readonly<Record<SteelPartGroup, { id: string }>> = {
  steel: /*i18n*/ { id: 'Steel' },
  buy: /*i18n*/ { id: 'Whole bars to buy' },
  feet: /*i18n*/ { id: 'Feet and blocks' },
  fixings: /*i18n*/ { id: 'Bolts and clamps' },
  more: /*i18n*/ { id: 'Shield, clips and earth' },
  civil: /*i18n*/ { id: 'Civil' },
};

const PART: Readonly<Record<SteelPartName, { id: string }>> = {
  leg: /*i18n*/ { id: 'Legs' },
  rafter: /*i18n*/ { id: 'Rafters' },
  purlin: /*i18n*/ { id: 'Purlins' },
  long: /*i18n*/ { id: 'Long bars' },
  rail: /*i18n*/ { id: 'Rails up the tilt' },
  brace: /*i18n*/ { id: 'Braces' },
  cross: /*i18n*/ { id: 'Front to back braces' },
  knee: /*i18n*/ { id: 'Knee braces' },
  beam: /*i18n*/ { id: 'Beams' },
  base: /*i18n*/ { id: 'Base rails' },
  post: /*i18n*/ { id: 'Posts' },
  roof_rail: /*i18n*/ { id: 'Rails' },
  short_rail: /*i18n*/ { id: 'Short rails' },
  under_rail: /*i18n*/ { id: 'Lower rails' },
  cable: /*i18n*/ { id: 'Cables' },
  cleat: /*i18n*/ { id: 'Angle cleats' },
  joint_plate: /*i18n*/ { id: 'Joint plates' },
  lip_plate: /*i18n*/ { id: 'Plates over the lips' },
  kit: /*i18n*/ { id: "From the maker's table" },
  stock: /*i18n*/ { id: 'Bars' },
  over: /*i18n*/ { id: 'Bought at its own length' },
  plate: /*i18n*/ { id: 'Base plates' },
  block: /*i18n*/ { id: 'Blocks' },
  ballast: /*i18n*/ { id: 'Weight blocks' },
  cap: /*i18n*/ { id: 'Caps on column stubs' },
  mat: /*i18n*/ { id: 'Rubber mats' },
  j_bolt: /*i18n*/ { id: 'J-bolts' },
  anchor: /*i18n*/ { id: 'Anchors' },
  cast_plate: /*i18n*/ { id: 'Wooden plate to cast the J-bolts' },
  roof_foot: /*i18n*/ { id: 'Roof feet' },
  hook: /*i18n*/ { id: 'Roof hooks' },
  bracket: /*i18n*/ { id: 'Brackets' },
  seam_clamp: /*i18n*/ { id: 'Seam clamps' },
  screw: /*i18n*/ { id: 'Screws' },
  hanger: /*i18n*/ { id: 'Hanger bolts' },
  line_anchor: /*i18n*/ { id: 'Cable anchors' },
  bolt: /*i18n*/ { id: 'Bolts' },
  mid_clamp: /*i18n*/ { id: 'Mid clamps' },
  end_clamp: /*i18n*/ { id: 'End clamps' },
  shield: /*i18n*/ { id: 'Wind shield' },
  shield_screw: /*i18n*/ { id: 'Shield screws' },
  clip: /*i18n*/ { id: 'Cable clips' },
  earth: /*i18n*/ { id: 'Earth points' },
  rod: /*i18n*/ { id: 'Sag rods' },
  flashing: /*i18n*/ { id: 'Flashed feet' },
  edge_flashing: /*i18n*/ { id: 'Edge flashing' },
  tray: /*i18n*/ { id: 'Trays' },
  gutter: /*i18n*/ { id: 'Gutters' },
  downpipe: /*i18n*/ { id: 'Downpipes' },
  concrete: /*i18n*/ { id: 'Concrete' },
  bonding: /*i18n*/ { id: 'Bonding agent' },
  grout: /*i18n*/ { id: 'Grout under plates' },
  shuttering: /*i18n*/ { id: 'Shuttering' },
  tie_bars: /*i18n*/ { id: 'Bars to tie the blocks' },
};

const PARTS = {
  title: /*i18n*/ { id: 'Parts' },
  inFrames: /*i18n*/ { id: 'in the frames' },
  barsOf: /*i18n*/ { id: '{count, plural, one {bar of {bar}} other {bars of {bar}}}' },
  leftOver: /*i18n*/ { id: 'left over' },
  price: /*i18n*/ { id: '{kg} to buy, {rate} a kg, steel only' },
  addPrice: /*i18n*/ { id: 'Add your steel price' },
  addPriceWhere: /*i18n*/ { id: 'In Catalog, Rates: per kg of steel' },
  offline: /*i18n*/ { id: 'Prices need the internet' },
  failed: /*i18n*/ { id: 'Could not get the price' },
  notTyped: /*i18n*/ { id: "From your frame maker's table or your engineer" },
  result: /*i18n*/ { id: 'The bars to cut and the papers: in the Result step.' },
  making: /*i18n*/ { id: 'Counting the parts…' },
} as const;

/** The words of Parts, a group of the Structure step's words. */
export function studioSteelPartsWords(t: T) {
  return {
    title: t(PARTS.title),
    group: (group: SteelPartGroup) => t(GROUP[group]),
    part: (part: SteelPartName) => t(PART[part]),
    inFrames: t(PARTS.inFrames),
    /** "bars of 6 m", under the count: `bar` already says its unit. */
    barsOf: (count: number, bar: string) => t(PARTS.barsOf, { count, bar }),
    leftOver: t(PARTS.leftOver),
    /** "842 kg to buy, ₹92 a kg, steel only": each figure already in the reader's format. */
    price: (kg: string, rate: string): TranslatedText => t(PARTS.price, { kg, rate }),
    addPrice: t(PARTS.addPrice),
    addPriceWhere: t(PARTS.addPriceWhere),
    offline: t(PARTS.offline),
    failed: t(PARTS.failed),
    notTyped: t(PARTS.notTyped),
    disclaimer: t(STRUCTURE_DISCLAIMER),
    result: t(PARTS.result),
    making: t(PARTS.making),
  };
}
