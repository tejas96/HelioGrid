import type { TranslatedText } from '@heliogrid/contracts';
import type { EngineerNote, EngineerStart, SteelCardNote } from '@heliogrid/domain';
import type { Translator } from '../runtime';
import { assembled } from './assembled';
import { STRUCTURE_DISCLAIMER } from './structure-disclaimer';

type T = Translator['t'];

/**
 * The list an engineer checks (`T-M05-005`): each line a fact and, under it, where it comes
 * from. A figure comes in the reader's format with its unit; a code's name, a maker's and a section's
 * are shown as written. Nothing says safe, strong, enough or passed.
 */
const LIST = {
  more: /*i18n*/ { id: 'For the engineer' },
  moreWhat: /*i18n*/ { id: 'the list to check and sign' },
  title: /*i18n*/ { id: 'For the engineer' },
  said: /*i18n*/ { id: 'Each fact, and where it comes from' },
  frames: /*i18n*/ { id: 'The frames' },
  starts: /*i18n*/ { id: 'Start values' },
  notes: /*i18n*/ { id: 'Notes' },
  place: /*i18n*/ { id: 'The place' },
  weight: /*i18n*/ { id: 'Weight on the roof' },
  frame: /*i18n*/ { id: '{count, plural, one {{name}, on # row} other {{name}, on # rows}}' },
  frameFrom: /*i18n*/ { id: 'Sizes from {source}' },
  frameOwn: /*i18n*/ { id: 'HelioGrid’s own start sizes, not a code' },
  company: /*i18n*/ { id: 'Your company’s frame' },
  limits: /*i18n*/ { id: 'Up to: {limits}' },
  limitsNone: /*i18n*/ { id: 'Its source names no limits' },
  limit: /*i18n*/ { id: '{name} {value}' },
  startsCount: /*i18n*/ {
    id: '{count, plural, one {# start value nobody changed} other {# start values nobody changed}}',
  },
  startsFrom: /*i18n*/ { id: 'HelioGrid’s own and the market’s start values: check each' },
  torque: /*i18n*/ { id: '{nm} Nm' },
  noneUnknown: /*i18n*/ { id: 'Not known' },
  factFrom: /*i18n*/ { id: '{source}, read {day}' },
  disclaimer: STRUCTURE_DISCLAIMER,
} as const;

const START: Readonly<Record<EngineerStart, { id: string }>> = {
  sizes: /*i18n*/ { id: 'sizes' },
  spacing: /*i18n*/ { id: 'spacing' },
  clamp: /*i18n*/ { id: 'clamp place' },
  blocks: /*i18n*/ { id: 'blocks' },
  bolts: /*i18n*/ { id: 'bolts' },
  braces: /*i18n*/ { id: 'braces' },
  zinc: /*i18n*/ { id: 'zinc' },
  level: /*i18n*/ { id: 'level floor' },
  coat: /*i18n*/ { id: 'bare concrete' },
};

const NOTE = {
  lowEdge: /*i18n*/ {
    id: '{count, plural, one {# row has its low edge under {least}} other {# rows have their low edge under {least}}}',
  },
  lowEdgeFrom: /*i18n*/ { id: 'The market’s least low edge' },
  walkUnder: /*i18n*/ {
    id: '{count, plural, one {People walk under # row} other {People walk under # rows}}',
  },
  walkUnderFree: /*i18n*/ { id: 'Free height asked under the beams: {free}' },
  walkUnderOwn: /*i18n*/ { id: 'The free height under the beams is the engineer’s' },
  weights: /*i18n*/ { id: 'Weights from the maker’s table or the engineer' },
  weightsFrom: /*i18n*/ { id: 'No weight is laid out until one of them gives it' },
  railless: /*i18n*/ { id: 'Rail-less brackets on the sheet' },
  raillessFrom: /*i18n*/ { id: 'Sheet at least {sheet}, ribs up to {rib}: the bracket maker’s' },
  cable: /*i18n*/ { id: '{maker}: the cables’ pull' },
  cableBy: /*i18n*/ { id: 'Taken by: {anchor}' },
  cableUnknown: /*i18n*/ { id: 'What takes the pull: not known' },
  inRoof: /*i18n*/ { id: '{maker}: heat behind the panels' },
  inRoofFrom: /*i18n*/ { id: 'The maker’s test papers' },
  pergola: /*i18n*/ { id: 'An engineer sizes the pergola’s beams' },
  pergolaFrom: /*i18n*/ { id: 'No source sizes them' },
  walks: /*i18n*/ {
    id: '{count, plural, one {# walkway: its load and anchors} other {# walkways: their loads and anchors}}',
  },
  walksFrom: /*i18n*/ { id: 'Drawn by the app, sized by the engineer' },
  caps: /*i18n*/ { id: 'Caps on column stubs carry the frame' },
  capsFrom: /*i18n*/ { id: 'The stubs below are the engineer’s to check' },
  coatOthers: /*i18n*/ { id: 'The waterproof coat round the blocks is made good by others' },
  coatOthersFrom: /*i18n*/ { id: 'What you said of the floor' },
  shield: /*i18n*/ {
    id: '{count, plural, one {No wind shield at the high edge of # row} other {No wind shield at the high edge of # rows}}',
  },
  shieldFrom: /*i18n*/ { id: 'The government rule asks for one' },
} as const;

/** What raised each of the card's notes, in plain words: what the design says, or does not say yet. */
const NOTE_FROM: Readonly<Record<SteelCardNote['kind'], { id: string }>> = {
  beams: /*i18n*/ { id: 'Tall rows on a slab with no beams marked' },
  tall: /*i18n*/ { id: 'The rows’ height in Panels' },
  slab: /*i18n*/ { id: 'Bolts in a slab whose thickness is not given' },
  blocks: /*i18n*/ { id: 'The blocks under the legs' },
  moved: /*i18n*/ { id: 'Things on the roof, from the Objects step' },
  stuck: /*i18n*/ { id: 'Things on the roof, from the Objects step' },
  not_made: /*i18n*/ { id: 'Rows of a kind this app makes no frame for yet' },
  floor_level: /*i18n*/ { id: 'No fall given for the floor' },
  coat: /*i18n*/ { id: 'Blocks on a floor whose coat is not given' },
  cyclones: /*i18n*/ { id: 'The weather of this place' },
};

const PLACE = {
  codeWind: /*i18n*/ { id: 'The code wind here: {wind}' },
  codeWindFrom: /*i18n*/ { id: '{code}, table of {version}' },
  cyclones: /*i18n*/ {
    id: '{count, plural, =0 {No cyclone passed within 100 km} one {# cyclone passed within 100 km} other {# cyclones passed within 100 km}}',
  },
  nearest: /*i18n*/ { id: 'Nearest: {name}, {km} away, {day}' },
  sea: /*i18n*/ { id: 'The sea is {km} away; zinc on the steel: {zinc}' },
  seaFar: /*i18n*/ { id: 'More than {km} from the sea; zinc on the steel: {zinc}' },
  factory: /*i18n*/ { id: 'A factory, chemical or power plant within 1 km: {said}' },
  yes: /*i18n*/ { id: 'yes' },
  no: /*i18n*/ { id: 'no' },
  notSaid: /*i18n*/ { id: 'not said' },
  factoryFrom: /*i18n*/ { id: 'What you said in Weather' },
  quake: /*i18n*/ { id: 'Earthquake zone {zone}' },
  quakeLoose: /*i18n*/ { id: 'Earthquake zone {zone}: loose weights can slide' },
  codeKnown: /*i18n*/ { id: 'Not known for this place' },
  coming: /*i18n*/ { id: 'Not read yet' },
  weatherFailed: /*i18n*/ { id: 'The weather of the place could not be read.' },
  strip: /*i18n*/ {
    id: '{panels, plural, one {{inStrip} of # panel in an edge strip} other {{inStrip} of # panels in an edge strip}}',
  },
  unknownNamed: /*i18n*/ { id: '{name}: not known' },
  comingNamed: /*i18n*/ { id: '{name}: not read yet' },
} as const;

const WALKS = {
  group: /*i18n*/ { id: 'Walkways' },
  walk: /*i18n*/ { id: 'Walkway {number}: {kg}' },
  legs: /*i18n*/ {
    id: '{count, plural, one {On # leg, {kg} on it} other {On # legs, {kg} on each}}',
  },
  noLegs: /*i18n*/ { id: 'On the roof: no leg carries it' },
  person: /*i18n*/ { id: 'A person stands on it: the app does not check that weight' },
} as const;

const WEIGHT = {
  foot: /*i18n*/ { id: 'Up to {kg} on one foot' },
  footFrom: /*i18n*/ {
    id: '{count, plural, one {# foot: panels and steel, no wind counted} other {# feet: panels and steel, no wind counted}}',
  },
  load: /*i18n*/ { id: 'Up to {kg} on a square metre' },
  loadFrom: /*i18n*/ { id: 'Panels and steel on the roof they cover, no wind counted' },
  panelKg: /*i18n*/ { id: 'A panel with no weight on its sheet is left out' },
  notMade: /*i18n*/ { id: 'The steel is not made yet, so its weight waits' },
  notMadeFrom: /*i18n*/ { id: 'The parts, once the steel is made' },
} as const;

type ExtraNote = Exclude<EngineerNote, SteelCardNote>;

/** An extra note's title and its source; figures already in the reader's format, in `said`. */
function noteSaid(t: T, note: ExtraNote, said: Readonly<Record<string, string>>) {
  switch (note.kind) {
    case 'low_edge':
      return [t(NOTE.lowEdge, { count: note.rows, least: said.least ?? '' }), t(NOTE.lowEdgeFrom)];
    case 'walk_under':
      return [
        t(NOTE.walkUnder, { count: note.rows }),
        said.free === undefined ? t(NOTE.walkUnderOwn) : t(NOTE.walkUnderFree, { free: said.free }),
      ];
    case 'weights':
      return [t(NOTE.weights), t(NOTE.weightsFrom)];
    case 'railless':
      return [
        t(NOTE.railless),
        t(NOTE.raillessFrom, { sheet: said.sheet ?? '', rib: said.rib ?? '' }),
      ];
    case 'cable':
      return [
        t(NOTE.cable, { maker: note.maker }),
        said.anchor === undefined ? t(NOTE.cableUnknown) : t(NOTE.cableBy, { anchor: said.anchor }),
      ];
    case 'in_roof':
      return [t(NOTE.inRoof, { maker: note.maker }), t(NOTE.inRoofFrom)];
    case 'pergola':
      return [t(NOTE.pergola), t(NOTE.pergolaFrom)];
    case 'walks':
      return [t(NOTE.walks, { count: note.count }), t(NOTE.walksFrom)];
    case 'caps':
      return [t(NOTE.caps), t(NOTE.capsFrom)];
    case 'coat_others':
      return [t(NOTE.coatOthers), t(NOTE.coatOthersFrom)];
    case 'shield':
      return [t(NOTE.shield, { count: note.rows }), t(NOTE.shieldFrom)];
  }
}

export function studioSteelEngineerWords(t: T) {
  return {
    more: t(LIST.more),
    moreWhat: t(LIST.moreWhat),
    title: t(LIST.title),
    said: t(LIST.said),
    group: {
      frames: t(LIST.frames),
      starts: t(LIST.starts),
      notes: t(LIST.notes),
      place: t(LIST.place),
      weight: t(LIST.weight),
    },
    frame: (name: TranslatedText | string, count: number) => t(LIST.frame, { name, count }),
    /** Where a frame's sizes come from; `null`: the app's own start, not a code. */
    frameFrom: (source: string | null) =>
      source === null ? t(LIST.frameOwn) : t(LIST.frameFrom, { source }),
    company: t(LIST.company),
    /** The limits its source names, each "legs apart 2.00 m"; none named, a line that says so. */
    limits: (named: readonly { readonly name: TranslatedText; readonly value: string }[]) =>
      named.length === 0
        ? t(LIST.limitsNone)
        : t(LIST.limits, {
            limits: assembled(named.map((one) => t(LIST.limit, one)).join(', ')),
          }),
    starts: (count: number) => t(LIST.startsCount, { count }),
    startsFrom: t(LIST.startsFrom),
    /** The start values by name, the torque among them in its own unit. */
    startsNamed: (starts: readonly EngineerStart[], torqueNm: number | null) =>
      assembled(
        [
          ...starts.map((start) => t(START[start])),
          ...(torqueNm === null ? [] : [t(LIST.torque, { nm: torqueNm })]),
        ].join(', '),
      ),
    /** An extra note's title and source, its figures in `said` by the note's own names. */
    note: (note: ExtraNote, said: Readonly<Record<string, string>> = {}) => noteSaid(t, note, said),
    /** What raised a card note, in plain words. */
    noteFrom: (kind: SteelCardNote['kind']) => t(NOTE_FROM[kind]),
    notKnown: t(LIST.noneUnknown),
    factFrom: (source: string, day: string) => t(LIST.factFrom, { source, day }),
    codeWind: (wind: string) => t(PLACE.codeWind, { wind }),
    codeWindFrom: (code: string, version: string) => t(PLACE.codeWindFrom, { code, version }),
    cyclones: (count: number) => t(PLACE.cyclones, { count }),
    nearest: (name: string, km: string, day: string) => t(PLACE.nearest, { name, km, day }),
    sea: (km: string, zinc: string, far: boolean) =>
      t(far ? PLACE.seaFar : PLACE.sea, { km, zinc }),
    factory: (said: boolean | null) =>
      t(PLACE.factory, {
        said: t(said === null ? PLACE.notSaid : said ? PLACE.yes : PLACE.no),
      }),
    factoryFrom: t(PLACE.factoryFrom),
    quake: (zone: string, loose: boolean) => t(loose ? PLACE.quakeLoose : PLACE.quake, { zone }),
    notKnownHere: t(PLACE.codeKnown),
    /** A fact of the place still asked, or asked again after it could not be read. */
    coming: t(PLACE.coming),
    weatherFailed: t(PLACE.weatherFailed),
    strip: (inStrip: number, panels: number) => t(PLACE.strip, { inStrip, panels }),
    /** A fact of the place by its name, not known here or not read yet. */
    unknownNamed: (name: string) => t(PLACE.unknownNamed, { name }),
    comingNamed: (name: string) => t(PLACE.comingNamed, { name }),
    walks: {
      group: t(WALKS.group),
      /** "Walkway 2: 84 kg": `kg` already in the reader's format. */
      walk: (number: number, kg: string) => t(WALKS.walk, { number, kg }),
      /** The legs that carry it and the kilos on each; none, it stands on the roof. */
      legs: (count: number, kg: string | null) =>
        count === 0 || kg === null ? t(WALKS.noLegs) : t(WALKS.legs, { count, kg }),
      person: t(WALKS.person),
    },
    foot: (kg: string) => t(WEIGHT.foot, { kg }),
    footFrom: (count: number) => t(WEIGHT.footFrom, { count }),
    load: (kg: string) => t(WEIGHT.load, { kg }),
    loadFrom: t(WEIGHT.loadFrom),
    panelKg: t(WEIGHT.panelKg),
    notMade: t(WEIGHT.notMade),
    notMadeFrom: t(WEIGHT.notMadeFrom),
    disclaimer: t(LIST.disclaimer),
  };
}
