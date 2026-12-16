import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelBuildStep, SteelJoint } from '@heliogrid/domain';
import type { Translator } from '../runtime';

type T = Translator['t'];

/**
 * The Structure step's views on the 3D (`T-M05-005`): the leg plan (`P04`), how it is built (`P06`), the
 * walk under the panels (`P07`) and what the customer sees (`P08`), and their places under More. A view
 * leaves by *Back*; nothing here prints or sends. Never a word that says safe, strong or enough.
 */

const PLAN = {
  row: /*i18n*/ { id: 'Row {row}, from corner {letter}' },
  rowTaps: /*i18n*/ { id: 'Row {row}: tap two points where the tape starts' },
  rowTapped: /*i18n*/ { id: 'Row {row}: now tap the way the tape runs' },
  start: /*i18n*/ { id: 'Start here: {mm} high' },
  startHere: /*i18n*/ { id: 'Start here' },
  on: /*i18n*/ { id: '{leg} + {length}' },
  next: /*i18n*/ { id: 'Next row' },
  before: /*i18n*/ { id: 'Row before' },
  legs: /*i18n*/ { id: 'Leg plan of row {row}' },
} as const;

const STEP: Readonly<Record<SteelBuildStep, { id: string }>> = {
  blocks: /*i18n*/ { id: 'Blocks' },
  plates: /*i18n*/ { id: 'Base plates' },
  legs: /*i18n*/ { id: 'Legs' },
  rafters: /*i18n*/ { id: 'Rafters' },
  purlins: /*i18n*/ { id: 'Purlins' },
  braces: /*i18n*/ { id: 'Braces' },
  clamps: /*i18n*/ { id: 'Clamps' },
  panels: /*i18n*/ { id: 'Panels' },
};

/** What a person does in each step, in one or two plain lines. */
const DO: Readonly<Record<Exclude<SteelBuildStep, 'blocks'>, { id: string }>> = {
  plates: /*i18n*/ { id: 'Set each base plate on its J-bolts. Level it to the start block.' },
  legs: /*i18n*/ { id: 'Stand each leg on its plate. Finger tight now.' },
  rafters: /*i18n*/ { id: 'Bolt each rafter to its legs. Finger tight now.' },
  purlins: /*i18n*/ { id: 'Lay the purlins on the rafters, the open side up the slope.' },
  braces: /*i18n*/ {
    id: 'Bolt the braces. Measure both diagonals of each row: they must be the same.',
  },
  clamps: /*i18n*/ { id: 'Set the clamps on the purlins where the panels will lie.' },
  panels: /*i18n*/ {
    id: 'Lay each panel and clamp it. Tighten each bolt to its torque once the row is level and square.',
  },
};

const TIGHTEN: Readonly<Record<SteelJoint, { id: string }>> = {
  leg_plate: /*i18n*/ { id: 'Tighten the leg to plate bolts, {bolt}: {nm}' },
  leg_rafter: /*i18n*/ { id: 'Tighten the leg to rafter bolts, {bolt}: {nm}' },
  rafter_purlin: /*i18n*/ { id: 'Tighten the rafter to purlin bolts, {bolt}: {nm}' },
  brace: /*i18n*/ { id: 'Tighten the brace bolts, {bolt}: {nm}' },
  clamp: /*i18n*/ { id: 'Tighten the clamp bolts, {bolt}: {nm}' },
  panel_bolt: /*i18n*/ { id: 'Tighten the bolts through the panels, {bolt}: {nm}' },
  bar_join: /*i18n*/ { id: 'Tighten the joint plate bolts, {bolt}: {nm}' },
  anchor: /*i18n*/ { id: 'Tighten the J-bolt nuts, {bolt}: {nm}' },
};

/** A bolt with no value in the table: its maker's, or for a J-bolt the block maker's or the engineer's. */
const TIGHTEN_MAKER: Readonly<Record<SteelJoint, { id: string }>> = {
  leg_plate: /*i18n*/ { id: "Tighten the leg to plate bolts, {bolt}, to the bolt maker's value" },
  leg_rafter: /*i18n*/ { id: "Tighten the leg to rafter bolts, {bolt}, to the bolt maker's value" },
  rafter_purlin: /*i18n*/ {
    id: "Tighten the rafter to purlin bolts, {bolt}, to the bolt maker's value",
  },
  brace: /*i18n*/ { id: "Tighten the brace bolts, {bolt}, to the bolt maker's value" },
  clamp: /*i18n*/ { id: "Tighten the clamp bolts, {bolt}, to the clamp maker's value" },
  panel_bolt: /*i18n*/ {
    id: "Tighten the bolts through the panels, {bolt}, to the panel maker's value",
  },
  bar_join: /*i18n*/ { id: "Tighten the joint plate bolts, {bolt}, to the bolt maker's value" },
  anchor: /*i18n*/ {
    id: "Tighten the J-bolt nuts, {bolt}, to the block maker's or your engineer's value",
  },
};

const BUILD = {
  title: /*i18n*/ { id: 'How it is built' },
  of: /*i18n*/ { id: '{at} of {of}' },
  cure: /*i18n*/ {
    id: 'Cast the blocks. Wait {days, plural, one {# day} other {# days}} before any steel stands on them.',
  },
  coat: /*i18n*/ {
    id: 'The blocks cut the waterproof coat in {count, plural, one {# place} other {# places}}. Restoring it is by others.',
  },
  bolts: /*i18n*/ { id: '{count, plural, one {# bolt {bolt}} other {# bolts {bolt}}}' },
  panels: /*i18n*/ { id: '{count, plural, one {# panel} other {# panels}}' },
  before: /*i18n*/ { id: 'Step before' },
  next: /*i18n*/ { id: 'Next step' },
  play: /*i18n*/ { id: 'Play every step' },
  pause: /*i18n*/ { id: 'Pause' },
} as const;

const WALK = {
  asked: /*i18n*/ {
    id: 'The subsidy asks {asked} free at the lowest steel. Tap the floor to walk, pull to look round.',
  },
  askedShort: /*i18n*/ { id: 'The subsidy asks {asked} free. Tap the floor to walk.' },
  free: /*i18n*/ {
    id: '{free} free to the lowest steel. Tap the floor to walk, pull to look round.',
  },
  freeShort: /*i18n*/ { id: '{free} free. Tap the floor to walk.' },
  walk: /*i18n*/ { id: 'Tap the floor to walk, pull to look round.' },
  mark: /*i18n*/ { id: '{free} free' },
  raise: /*i18n*/ { id: 'Raise this row {by}' },
} as const;

const CUSTOMER = {
  title: /*i18n*/ { id: 'Your solar roof' },
  draft: /*i18n*/ { id: 'A draft. An engineer signs first.' },
} as const;

const MORE = {
  customer: /*i18n*/ { id: 'Show the customer' },
  customerWhat: /*i18n*/ { id: 'no kilos, no price, no buttons' },
  build: /*i18n*/ { id: 'How it is built' },
  buildWhat: /*i18n*/ { id: 'the order of work, step by step' },
  walk: /*i18n*/ { id: 'Walk under' },
  walkWhat: /*i18n*/ { id: 'stand under the panels at eye height' },
} as const;

/** The words of the steel's views, a group of the Structure step's words. */
export function studioSteelViewsWords(t: T) {
  return {
    plan: {
      /** "Row 6, from corner A". */
      row: (row: number, letter: string) => t(PLAN.row, { row, letter }),
      rowTaps: (row: number, tapped: boolean) => t(tapped ? PLAN.rowTapped : PLAN.rowTaps, { row }),
      /** "Start here: 300 mm high": `mm` already in the reader's format; `null` with no block. */
      start: (mm: string | null): TranslatedText =>
        mm === null ? t(PLAN.startHere) : t(PLAN.start, { mm }),
      /** "9 + 2.47": on from leg 9, the length already in the reader's units. */
      on: (leg: number, length: string) => t(PLAN.on, { leg, length }),
      next: t(PLAN.next),
      before: t(PLAN.before),
      legs: (row: number) => t(PLAN.legs, { row }),
    },
    build: {
      title: t(BUILD.title),
      step: (step: SteelBuildStep) => t(STEP[step]),
      of: (at: number, of: number) => t(BUILD.of, { at, of }),
      does: (step: Exclude<SteelBuildStep, 'blocks'>) => t(DO[step]),
      cure: (days: number) => t(BUILD.cure, { days }),
      coat: (count: number) => t(BUILD.coat, { count }),
      /** One joint's torque, `nm` already says its unit; `null`: the maker's value. */
      tighten: (joint: SteelJoint, bolt: string, nm: string | null): TranslatedText =>
        nm === null ? t(TIGHTEN_MAKER[joint], { bolt }) : t(TIGHTEN[joint], { bolt, nm }),
      bolts: (count: number, bolt: string) => t(BUILD.bolts, { count, bolt }),
      panels: (count: number) => t(BUILD.panels, { count }),
      before: t(BUILD.before),
      next: t(BUILD.next),
      play: t(BUILD.play),
      pause: t(BUILD.pause),
    },
    walk: {
      /** The one line at the top: the subsidy's height where it asks one, else the free height. */
      said: (free: string | null, asked: string | null, short: boolean): TranslatedText => {
        if (asked !== null) return t(short ? WALK.askedShort : WALK.asked, { asked });
        if (free !== null) return t(short ? WALK.freeShort : WALK.free, { free });
        return t(WALK.walk);
      },
      mark: (free: string) => t(WALK.mark, { free }),
      raise: (by: string) => t(WALK.raise, { by }),
    },
    customer: { title: t(CUSTOMER.title), draft: t(CUSTOMER.draft) },
    more: {
      customer: t(MORE.customer),
      customerWhat: t(MORE.customerWhat),
      build: t(MORE.build),
      buildWhat: t(MORE.buildWhat),
      walk: t(MORE.walk),
      walkWhat: t(MORE.walkWhat),
    },
  };
}
