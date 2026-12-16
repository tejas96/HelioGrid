import type { LegOutSaid } from './steel-edit-legs';
import {
  type LegSheet,
  type PartScope,
  type SteelPick,
  type SteelRowNumber,
  type SteelViewKind,
  type StructureFoot,
  steelCardStands,
  steelViewHoldsScene,
  structureFootUnder,
} from './steel-foot';
import type { CardFrame } from './steel-ready';
import type { ReadyAsk } from './steel-ready-words';
import {
  type SteelHandEvent,
  type SteelHandState,
  steelHandAfter,
  withScope,
} from './steel-step-hand';

// The Structure step's screen modules reach the index through this one: its foot, what it draws, its notes.
export * from './steel-answers';
export * from './steel-away';
export * from './steel-build';
export * from './steel-card';
export * from './steel-draw';
export * from './steel-edit-leg-sizes';
export * from './steel-edit-legs';
export * from './steel-edit-parts';
export * from './steel-edit-purlins';
export * from './steel-edit-rows';
export * from './steel-edit-split';
export * from './steel-engineer';
export * from './steel-foot';
export * from './steel-lost';
export * from './steel-notes';
export * from './steel-own-frames';
export * from './steel-parts';
export * from './steel-picked';
export * from './steel-section-name';
export * from './steel-tape';
export * from './steel-walk';
export * from './steel-walks';
export * from './weather-shown';

/**
 * The Structure step's own state (`T-M05-005`): what stands at its foot and what is looked at there.
 * The design's changes are `steel-edit.ts`'s; this holds only what the screen shows. With no steel
 * yet the first card stands there by itself, until × puts it aside (`M23`); so one Undo of the yes
 * brings the card back, and Redo the steel.
 */

export interface SteelStepState extends SteelHandState {
  /** A part opened over the step; `null`: the bar, or with no steel yet the card (or its one line). */
  readonly foot: StructureFoot | null;
  /** The frame picked on each line of the card, by the line's key; a line with none takes its first. */
  readonly picks: Readonly<Record<string, CardFrame>>;
  /** The line of the card whose frames stand open (`R11`); `null`: the lines, or the one line's frames. */
  readonly line: string | null;
  /** The legs moved off a thing or with no free place were looked at, until the next yes (`E01`, `E02`). */
  readonly feetSeen: boolean;
  /** × on the first card, or *Go on without*: no steel, nothing saved, until *Choose steel*. */
  readonly declined: boolean;
  /** How many times *Try again* was pressed: each asks the maker anew. */
  readonly tries: number;
  /** *Sizes* on the bar: the marks on the steel show (§9); a picked part shows its own either way. */
  readonly sizes: boolean;
}

export const STEEL_STEP_START: SteelStepState = {
  foot: null,
  picks: {},
  line: null,
  feetSeen: false,
  declined: false,
  tries: 0,
  sizes: false,
  picked: null,
  notHere: [],
  keepOwn: true,
};

export type SteelStepEvent =
  /** The card: *Choose steel*, or the steel's name on the bar. */
  | { readonly type: 'open_card' }
  | { readonly type: 'pick'; readonly line: string; readonly ready: CardFrame }
  /** A line of the card opened, or back to the lines with `null`. */
  | { readonly type: 'open_line'; readonly line: string | null }
  /** A question of a line: on its card, or from the notes once the steel stands. */
  | { readonly type: 'open_ask'; readonly line: string; readonly ask: ReadyAsk }
  | { readonly type: 'open_maker'; readonly ready: 'cable' | 'in_roof' }
  /** More: the floor, a pergola, the clamp points with no rib. */
  | { readonly type: 'open_floor' }
  | { readonly type: 'open_frame'; readonly frame: 'pergola' | 'ribs' }
  /** The moved and stuck legs were looked at. */
  | { readonly type: 'feet_seen' }
  /** × on the card: with no steel, the design goes on without it. */
  | { readonly type: 'card_closed'; readonly hasSteel: boolean }
  /** The yes was saved. */
  | { readonly type: 'used' }
  | { readonly type: 'open_more' }
  | { readonly type: 'open_notes' }
  /** A view of the steel: Parts, the leg plan, how it is built, the walk, or what the customer sees. */
  | { readonly type: 'open_view'; readonly view: SteelViewKind }
  /** *Weather* on the bar: the facts of the place, closed with ×. */
  | { readonly type: 'open_weather' }
  /** More, *Walkways*: the paths offered, and each walkway's choices. */
  | { readonly type: 'open_walks' }
  /** More, *Your own frames* or *For the engineer*. */
  | { readonly type: 'open_own'; readonly part: 'frames' | 'engineer' }
  /** Done, ×, Esc: the part on top closes, and what opened it comes back. */
  | { readonly type: 'close' }
  /** The maker failed: *Try again*, or go on without steel. */
  | { readonly type: 'retry' }
  | { readonly type: 'go_without' }
  /** Out of the step: what is open closes; × on the card stays said. */
  | { readonly type: 'leave' }
  /** *Sizes* on the bar, on or off. */
  | { readonly type: 'sizes' }
  /** A finger picked a part of the steel: its sheet opens over the bar. */
  | { readonly type: 'pick_part'; readonly pick: SteelPick }
  /** A tap on a row's mark: its number opens. */
  | { readonly type: 'open_number'; readonly row: number; readonly number: SteelRowNumber }
  /** A picked leg's sheet: its section, or its row's height; `kgFrom` the steel's kilos now. */
  | {
      readonly type: 'open_leg';
      readonly sheet: LegSheet;
      readonly pick: SteelPick;
      readonly kgFrom: number | null;
    }
  /** The switch of a sheet that changes a part: this part, its row, every row on its frame. */
  | { readonly type: 'scope'; readonly scope: PartScope }
  /** Legs to place: *Add a leg*, or *Copy* of the picked one. */
  | { readonly type: 'place'; readonly pick: SteelPick | null }
  /** A leg taken out past a rule-book line, or one that stays; `null`: it went, and nothing is said. */
  | { readonly type: 'leg_out'; readonly pick: SteelPick; readonly said: LegOutSaid | null }
  /** Rows, joints and feet changed by hand, All steel, the floor's fall, a rod, the card on steel. */
  | SteelHandEvent;

/** A question opened over the card comes back to it; else to the bar. */
const cardOf = (state: SteelStepState): 'card' | null =>
  state.foot === null || steelCardStands(state.foot) ? 'card' : null;

/** A part with nothing of its own opens at the foot; the same state where it stands there already. */
const footOpened = (state: SteelStepState, foot: StructureFoot): SteelStepState =>
  state.foot?.kind === foot.kind ? state : { ...state, foot };

/** A part picked opens its sheet; not while a view holds the 3D, whose taps are its own. */
const partPicked = (state: SteelStepState, pick: SteelPick): SteelStepState =>
  steelViewHoldsScene(state.foot) ? state : { ...state, foot: { kind: 'part', pick } };

/** The notes open over what stands now: the card, or More. */
const notesFrom = (foot: StructureFoot | null): 'card' | 'more' =>
  foot?.kind === 'more' ? 'more' : 'card';

const ROOF_EVENTS = new Set<SteelStepEvent['type']>([
  'pick',
  'open_line',
  'open_ask',
  'open_maker',
  'open_floor',
  'open_frame',
  'feet_seen',
]);

type RoofEvent = Extract<
  SteelStepEvent,
  {
    readonly type:
      | 'pick'
      | 'open_line'
      | 'open_ask'
      | 'open_maker'
      | 'open_floor'
      | 'open_frame'
      | 'feet_seen';
  }
>;

const isRoofEvent = (event: SteelStepEvent): event is RoofEvent => ROOF_EVENTS.has(event.type);

/** The state after an event of the card's roofs: a pick, a line opened, a question or a sheet. */
function roofStepAfter(state: SteelStepState, event: RoofEvent): SteelStepState {
  switch (event.type) {
    case 'pick':
      return state.picks[event.line] === event.ready
        ? state
        : { ...state, picks: { ...state.picks, [event.line]: event.ready } };
    case 'open_line':
      return state.line === event.line ? state : { ...state, line: event.line };
    case 'open_ask':
      return {
        ...state,
        foot: { kind: 'ask', line: event.line, ask: event.ask, from: cardOf(state) },
      };
    case 'open_maker':
      return { ...state, foot: { kind: 'maker', ready: event.ready, from: cardOf(state) } };
    case 'open_floor':
      return { ...state, foot: { kind: 'floor' } };
    case 'open_frame':
      return { ...state, foot: { kind: event.frame } };
    case 'feet_seen':
      return state.feetSeen ? state : { ...state, feetSeen: true };
  }
}

/** The state after an event; the same object where nothing changed. */
export function steelStepAfter(state: SteelStepState, event: SteelStepEvent): SteelStepState {
  if (isRoofEvent(event)) return roofStepAfter(state, event);
  switch (event.type) {
    case 'open_card':
      return {
        ...state,
        foot: { kind: 'card' },
        declined: false,
        picks: {},
        line: null,
        keepOwn: true,
      };
    case 'card_closed':
      return { ...state, foot: null, picks: {}, line: null, declined: !event.hasSteel };
    case 'used':
      return { ...state, foot: null, picks: {}, line: null, declined: false, feetSeen: false };
    case 'open_more':
      return footOpened(state, { kind: 'more' });
    case 'open_notes':
      return { ...state, foot: { kind: 'notes', from: notesFrom(state.foot) } };
    case 'open_view':
      return footOpened(state, { kind: event.view });
    case 'open_weather':
      return footOpened(state, { kind: 'weather' });
    case 'open_walks':
      return footOpened(state, { kind: 'walks' });
    case 'open_own':
      return footOpened(state, { kind: event.part });
    case 'close':
      return state.foot === null ? state : { ...state, foot: structureFootUnder(state.foot) };
    case 'retry':
      return { ...state, tries: state.tries + 1 };
    case 'go_without':
      return { ...state, foot: null, declined: true };
    case 'leave':
      return state.foot === null ? state : { ...state, foot: null };
    case 'sizes':
      return { ...state, sizes: !state.sizes };
    case 'pick_part':
      return partPicked(state, event.pick);
    case 'open_number':
      return { ...state, foot: { kind: 'number', row: event.row, number: event.number } };
    case 'open_leg': {
      // Height is the row's own number, so its switch starts on the row; a shape on the leg tapped.
      const scope = event.sheet === 'height' ? 'row' : 'part';
      const { sheet, pick, kgFrom } = event;
      return { ...state, foot: { kind: 'leg', sheet, pick, scope, kgFrom } };
    }
    case 'scope':
      return withScope(state, event.scope);
    case 'place':
      return { ...state, foot: { kind: 'place', pick: event.pick } };
    case 'leg_out':
      return {
        ...state,
        foot: event.said === null ? null : { kind: 'leg_out', pick: event.pick, said: event.said },
      };
    default:
      return steelHandAfter(state, event);
  }
}
