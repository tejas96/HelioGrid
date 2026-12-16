import type { TranslatedText } from '@heliogrid/contracts';
import type { CardFrame, LegFrame, RoofMaterial } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { studioSteelFollowWords } from './studio-steel-follow';
import { studioSteelLegsWords } from './studio-steel-legs';
import { studioSteelNotesWords } from './studio-steel-notes';
import { studioSteelPartsWords } from './studio-steel-parts';
import { studioSteelRoofsWords } from './studio-steel-roofs';
import { studioSteelRowsWords } from './studio-steel-rows';
import { studioSteelSizesWords } from './studio-steel-sizes';
import { studioSteelViewsWords } from './studio-steel-views';
import { studioSteelWalksWords } from './studio-steel-walks';

type T = Translator['t'];

/**
 * The Structure step (`T-M05-005`): its first card, its bar at rest, and the lines it says while it
 * has no steel. A section's name (C 70 × 40 × 15 × 2.0), mm, kg and a code's name (MNRE) are never
 * translated; never a word that says strong, safe, enough or passed.
 */
const FRAME: Readonly<Record<LegFrame | 'weights', { id: string }>> = {
  channel: /*i18n*/ { id: 'C section' },
  strut: /*i18n*/ { id: 'Slotted strut' },
  tube: /*i18n*/ { id: 'Square tube' },
  weights: /*i18n*/ { id: 'Frame on weights' },
};

const CARD = {
  title: /*i18n*/ { id: '{count, plural, one {Steel for # panel} other {Steel for # panels}}' },
  legs: /*i18n*/ { id: '{count, plural, one {# leg} other {# legs}}' },
  lightest: /*i18n*/ { id: 'Lightest' },
  which: /*i18n*/ { id: 'Which steel?' },
  working: /*i18n*/ { id: 'Working out' },
  sizesCode: /*i18n*/ {
    id: 'Start sizes: {code}, which names no wind speed. Your engineer checks it and signs before you build.',
  },
  sizesCodeWind: /*i18n*/ {
    id: 'Start sizes: {code}, which names no wind speed. The code wind here: {wind}. Your engineer checks it and signs before you build.',
  },
  sizesCodeShort: /*i18n*/ {
    id: 'Sizes: {code}, which names no wind speed. Your engineer checks.',
  },
  sizesCodeWindShort: /*i18n*/ {
    id: 'Sizes: {code}, which names no wind speed. Code wind here: {wind}. Your engineer checks.',
  },
  sizesOwn: /*i18n*/ {
    id: "Start sizes: HelioGrid's own, not a code. Your engineer checks it and signs before you build.",
  },
  sizesOwnShort: /*i18n*/ { id: "Sizes: HelioGrid's own, not a code. Your engineer checks." },
  use: /*i18n*/ { id: 'Use this steel' },
  pick: /*i18n*/ { id: 'Use {frame}: {kg}, {legs}' },
} as const;

const BAR = {
  andMore: /*i18n*/ { id: '{name} and {count, plural, one {# more} other {# more}}' },
  bars: /*i18n*/ { id: '{count, plural, one {# bar of {bar}} other {# bars of {bar}}}' },
  choose: /*i18n*/ { id: 'Choose another steel: {name}' },
  sizes: /*i18n*/ { id: 'Sizes' },
  parts: /*i18n*/ { id: 'Parts' },
  plan: /*i18n*/ { id: 'Leg plan' },
  weather: /*i18n*/ { id: 'Weather' },
  more: /*i18n*/ { id: 'More' },
  tools: /*i18n*/ { id: 'Steel tools' },
  done: /*i18n*/ { id: 'Done' },
} as const;

const SAID = {
  making: /*i18n*/ { id: 'Making the steel…' },
  failed: /*i18n*/ { id: 'Could not make the steel' },
  failedWhy: /*i18n*/ { id: 'Your panels are as you left them.' },
  retry: /*i18n*/ { id: 'Try again' },
  without: /*i18n*/ { id: 'Go on without' },
  none: /*i18n*/ {
    id: '{count, plural, one {No steel under this panel yet} other {No steel under these # panels yet}}',
  },
  choose: /*i18n*/ { id: 'Choose steel' },
  noPanels: /*i18n*/ { id: 'Put panels first' },
  backTo: /*i18n*/ { id: 'Back to {step}' },
} as const;

/** The Structure step's words, one group of the studio canvas's (`studioCanvasWords`). */
export function studioSteelWords(t: T) {
  /** The line under the frames: where the start sizes come from, and the code's wind where it is known. */
  const sizes = (code: string | null, wind: string | null, short: boolean): TranslatedText => {
    if (code === null) return t(short ? CARD.sizesOwnShort : CARD.sizesOwn);
    if (wind === null) return t(short ? CARD.sizesCodeShort : CARD.sizesCode, { code });
    return t(short ? CARD.sizesCodeWindShort : CARD.sizesCodeWind, { code, wind });
  };
  const legs = (count: number) => t(CARD.legs, { count });
  const roofs = studioSteelRoofsWords(t);
  /** A frame's name; a roof frame's on the roof it stands on, where its name follows the material. */
  const frame = (ready: CardFrame, on: RoofMaterial = 'rcc'): TranslatedText => {
    const own = (FRAME as Readonly<Record<string, { id: string }>>)[ready];
    return own === undefined ? (roofs.roofFrame(ready, on) ?? t(FRAME.channel)) : t(own);
  };
  return {
    ...studioSteelNotesWords(t),
    /** The sizes on the steel, a picked part and a row's number (§9). */
    marks: studioSteelSizesWords(t),
    /** A leg changed by hand: its acts, a pull, its section, its row's height, legs placed and taken out. */
    hand: studioSteelLegsWords(t),
    /** Rows, joints and feet changed by hand, All steel, the floor's fall, a slab joint. */
    rows: studioSteelRowsWords(t),
    parts: studioSteelPartsWords(t),
    views: studioSteelViewsWords(t),
    /** The walkways: the paths offered, each one's choices, the line at the top (§7.6). */
    walks: studioSteelWalksWords(t),
    /** What changed while away, the question before steel a hand changed goes, own frames, the engineer's list. */
    follow: studioSteelFollowWords(t),
    /** Every roof on the card: its frames, their words, its questions and their sheets. */
    roofs,
    frame,
    cardTitle: (panels: number) => t(CARD.title, { count: panels }),
    legs,
    lightest: t(CARD.lightest),
    which: t(CARD.which),
    working: t(CARD.working),
    sizes,
    use: t(CARD.use),
    /** A tile as a screen reader says it; `kg` already in the reader's format. */
    pickFrame: (ready: CardFrame, kg: string, count: number, on?: RoofMaterial) =>
      t(CARD.pick, { frame: frame(ready, on), kg, legs: legs(count) }),
    /** "C section and 1 more": the name most rows have, and how many other frames there are. */
    barName: (name: TranslatedText, others: number): TranslatedText =>
      others === 0 ? name : t(BAR.andMore, { name, count: others }),
    /** "52 bars of 6 m": `bar` already says its unit. */
    bars: (count: number, bar: string) => t(BAR.bars, { count, bar }),
    chooseAgain: (name: TranslatedText) => t(BAR.choose, { name }),
    place: {
      sizes: t(BAR.sizes),
      parts: t(BAR.parts),
      plan: t(BAR.plan),
      weather: t(BAR.weather),
      more: t(BAR.more),
    },
    done: t(BAR.done),
    tools: t(BAR.tools),
    making: t(SAID.making),
    failed: t(SAID.failed),
    failedWhy: t(SAID.failedWhy),
    retry: t(SAID.retry),
    without: t(SAID.without),
    none: (panels: number) => t(SAID.none, { count: panels }),
    choose: t(SAID.choose),
    noPanels: t(SAID.noPanels),
    /** "Back to Panels": the step that sent the person here, by its name. */
    backTo: (step: TranslatedText) => t(SAID.backTo, { step }),
  };
}
