import type { Translator } from '../runtime';

type T = Translator['t'];

/**
 * The Structure step's card while something is not in yet, and the card over steel that stands
 * (`T-M05-005`): the storm facts still read or not read, a frame the maker could not make, why the yes
 * waits, *As now* and the legs before and after, and the company's makers still read. Figures come in
 * the reader's format; never a word that says strong, safe, enough or passed.
 */
const STORM = {
  asking: /*i18n*/ { id: 'Reading the storms here. Block feet start plain until then.' },
  failed: /*i18n*/ { id: 'The storms here could not be read. Block feet start plain.' },
} as const;

const MADE = {
  tile: /*i18n*/ { id: 'Could not make this one' },
  yesWaits: /*i18n*/ { id: 'One frame could not be made, so the yes waits for it.' },
} as const;

const OWN = {
  past: /*i18n*/ { id: 'Goes past a signed limit' },
} as const;

const CHANGE = {
  title: /*i18n*/ { id: 'Change the steel?' },
  asNow: /*i18n*/ { id: 'As now' },
  asNowSaid: /*i18n*/ { id: 'Keep the steel as now: {kg}, {legs}' },
  legs: /*i18n*/ {
    id: '{count, plural, one {Change {from} to # leg} other {Change {from} to # legs}}',
  },
  now: /*i18n*/ { id: 'Now' },
} as const;

const MAKERS = {
  reading: /*i18n*/ { id: 'Reading your makers…' },
  failed: /*i18n*/ { id: 'Your makers could not be read.' },
  notAddable: /*i18n*/ {
    id: 'This market has no rail for a maker’s frame yet, so none can be kept.',
  },
} as const;

/** The card's words while a part of it is not in, and over steel that stands. */
export function studioSteelCardWords(t: T) {
  return {
    storm: (failed: boolean) => t(failed ? STORM.failed : STORM.asking),
    tileFailed: t(MADE.tile),
    yesWaits: t(MADE.yesWaits),
    /** A company frame's tile where the roof goes past a limit its signer named. */
    ownPast: t(OWN.past),
    change: {
      title: t(CHANGE.title),
      asNow: t(CHANGE.asNow),
      /** A screen reader's *As now*: `kg` and `legs` already in the reader's words. */
      asNowSaid: (kg: string, legs: string) => t(CHANGE.asNowSaid, { kg, legs }),
      /** "Change 64 to 56 legs": `from` already in the reader's format. */
      legs: (from: string, count: number) => t(CHANGE.legs, { from, count }),
      now: t(CHANGE.now),
    },
    makers: {
      reading: t(MAKERS.reading),
      failed: t(MAKERS.failed),
      notAddable: t(MAKERS.notAddable),
    },
  };
}
