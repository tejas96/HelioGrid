import type { GroundPoint } from './ground';
import type { PanelWant, RoofChoice } from './panel-card';
import type { PanelFacts } from './panels';
import { ADD_START, type AddPanels, addChosen } from './panels-add';
import {
  isPickerEvent,
  type PanelNumber,
  type PanelPickerEvent,
  type PanelPickerState,
  PICKER_START,
  pickerAfter,
} from './panels-picker';
import type { SafetyItem, SafetyKind } from './panels-safety';
import { isRowHandEvent, type RowHand, type RowHandEvent, rowHandAfter } from './row-hand';

/**
 * The Panels step's own state (`T-M05-004`): what stands at its foot and what is picked there. The
 * design's changes are `panels-edit.ts`'s; this holds only what the screen shows.
 */

/** The ways past the end of the slider (S2 to S4), the free ones first. */
export const MORE_ROOMS = [
  /** The sides traced from a photo measured: their spare comes back. */
  'measure',
  /** Places with less of their sun than the market takes. */
  'shady',
  /** Rows on tall frames over the things people reach from below. */
  'over',
  /** A lower roof's panels lifted out of the shade of the wall beside it. */
  'level',
] as const;
export type MoreRoom = (typeof MORE_ROOMS)[number];

/** The card that offers a layout, as a person has it now; nothing of it is saved until its yes. */
export interface PanelCardState {
  /** The one roof it lays, from that roof's own *Place*; `null`: every roof of the design. */
  readonly on: string | null;
  /** Its lines, or the ways to make more room, stand in the pictures' place. */
  readonly page: 'offer' | 'lines' | 'more';
  /** The way to make more room that is looked at; `null`: the first one. */
  readonly more: MoreRoom | null;
  /** How many panels; `null` until the first layout says what the need comes to. */
  readonly want: PanelWant | null;
  /** How many is typed, in two boxes, in the slider's place. */
  readonly typing: boolean;
  /** What was chosen for each roof on this card, by the roof's id. */
  readonly choices: Readonly<Record<string, RoofChoice>>;
}

export const PANEL_CARD_START: PanelCardState = {
  on: null,
  page: 'offer',
  more: null,
  want: null,
  typing: false,
  choices: {},
};

/** What stands at the foot of the step; with nothing open, its pill does. */
export type PanelsFoot =
  | { readonly kind: 'card' }
  /** Every row of the design in one list; a row may be in hand beside it. */
  | { readonly kind: 'rows' }
  /** Several rows are picked: a press on the model draws a box over them. */
  | { readonly kind: 'many' }
  /** Panels added by hand. */
  | ({ readonly kind: 'add' } & AddPanels)
  /**
   * `from`: what opened it, which comes back once it closes. `row`: it picks another panel for the
   * rows in hand, this one first; `null`, for what the step lays next.
   */
  | {
      readonly kind: 'picker';
      readonly picker: PanelPickerState;
      readonly from: 'card' | 'pill' | 'many';
      readonly row: string | null;
    }
  /** The roof waits for a tap where people come up; `from` as above. */
  | { readonly kind: 'way_up'; readonly from: 'card' | 'pill' }
  /** The question over the panels that no longer fit. */
  | { readonly kind: 'cut' }
  /** Why this place of a roof is empty. */
  | { readonly kind: 'why'; readonly on: string; readonly at: GroundPoint; readonly reachM: number }
  /** The way a person walks to every panel. */
  | { readonly kind: 'way' }
  /** Safety and free space, its walkway's width on the slider. */
  | { readonly kind: 'safety' }
  /** The roof waits for a rail, a lifeline, a rod or an area to be put on it. */
  | { readonly kind: 'draw'; readonly what: SafetyKind }
  /** One of them, picked: its height, and Delete. */
  | { readonly kind: 'item'; readonly item: SafetyItem };

export interface PanelsStepState {
  readonly foot: PanelsFoot | null;
  readonly card: PanelCardState;
  /** The row in hand; `null` with none. */
  readonly hand: RowHand | null;
  /** The numbers a person filled in for a panel here, by the panel's key: this design's copy alone. */
  readonly filled: Readonly<Record<string, Partial<PanelFacts>>>;
}

export const PANELS_STEP_START: PanelsStepState = {
  foot: null,
  card: PANEL_CARD_START,
  hand: null,
  filled: {},
};

export type PanelsStepEvent =
  | RowHandEvent
  | PanelPickerEvent
  /** The card opens on a fresh offer: for every roof, or for one of them alone. */
  | { readonly type: 'open_card'; readonly on: string | null }
  /** A choice for these roofs: how they hold their panels, how the rows lie, which sides are on. */
  | { readonly type: 'choose'; readonly roofs: readonly string[]; readonly to: RoofChoice }
  | { readonly type: 'want'; readonly want: PanelWant | null }
  | { readonly type: 'typing'; readonly on: boolean }
  | { readonly type: 'lines'; readonly open: boolean }
  /** The ways to make more room, with one of them looked at; or back to the offer. */
  | { readonly type: 'more'; readonly open: boolean; readonly pick: MoreRoom | null }
  | { readonly type: 'open_way_up' }
  | { readonly type: 'open_cut' }
  | {
      readonly type: 'open_why';
      readonly on: string;
      readonly at: GroundPoint;
      readonly reachM: number;
    }
  | { readonly type: 'open_way' }
  | { readonly type: 'open_rows' }
  | { readonly type: 'open_many' }
  | { readonly type: 'open_add'; readonly way: AddPanels['way'] }
  /** One, a block or an area; upright or sideways; the block's size; the area drawn; a tap that missed. */
  | { readonly type: 'add_choose'; readonly to: Partial<AddPanels> }
  | { readonly type: 'open_safety' }
  | { readonly type: 'draw_safety'; readonly what: SafetyKind }
  | { readonly type: 'pick_safety'; readonly item: SafetyItem }
  /** The picker, with the step's panel picked on it. */
  | {
      readonly type: 'open_picker';
      readonly picked: string | null;
      readonly row: string | null;
    }
  /** A number of the picked panel's datasheet typed; `null` lets it go. */
  | {
      readonly type: 'fill_fact';
      readonly key: string;
      readonly fact: PanelNumber;
      readonly value: number | null;
    }
  /** The part on top closes: the picker and the way up go back to what opened them. */
  | { readonly type: 'close' }
  /** The step left, or its yes said: nothing is open. What was filled in stays for this opening. */
  | { readonly type: 'reset' };

function filledAfter(
  filled: PanelsStepState['filled'],
  event: Extract<PanelsStepEvent, { type: 'fill_fact' }>,
): PanelsStepState['filled'] {
  const { [event.fact]: _old, ...others } = filled[event.key] ?? {};
  const facts = event.value === null ? others : { ...others, [event.fact]: event.value };
  return { ...filled, [event.key]: facts };
}

/** The card after an act on it. */
function cardAfter(card: PanelCardState, event: PanelsStepEvent): PanelCardState {
  switch (event.type) {
    case 'choose': {
      const chosen = event.roofs.map((on) => [on, { ...card.choices[on], ...event.to }] as const);
      return { ...card, choices: { ...card.choices, ...Object.fromEntries(chosen) } };
    }
    case 'want':
      return { ...card, want: event.want };
    case 'typing':
      return { ...card, typing: event.on };
    case 'lines':
      return { ...card, page: event.open ? 'lines' : 'offer' };
    case 'more':
      return { ...card, page: event.open ? 'more' : 'offer', more: event.pick };
    default:
      return card;
  }
}

/** The card stands at the foot, or waits under the part on top of it. */
export const cardStands = (foot: PanelsFoot | null): boolean =>
  foot?.kind === 'card' || (foot !== null && 'from' in foot && foot.from === 'card');

/** One line about the roof stands at the foot: the roof still answers a tap beside it. */
export const footGivesWay = (foot: PanelsFoot | null): boolean =>
  foot?.kind === 'why' || foot?.kind === 'way' || foot?.kind === 'item';

/** It opens beside its own tool, as the Objects step's lists do; on a phone it holds the foot. */
export const footBeside = (foot: PanelsFoot | null): boolean =>
  foot?.kind === 'rows' || foot?.kind === 'add';

/** It holds the foot alone: the tools and the pill wait. */
export const footAlone = (foot: PanelsFoot | null): boolean =>
  foot !== null && foot.kind !== 'many' && !footBeside(foot);

/** A row may be in hand beside what stands open. */
export const footLetsRows = (foot: PanelsFoot | null): boolean =>
  foot === null || foot.kind === 'rows' || foot.kind === 'many' || footGivesWay(foot);

/** What opened the part that opens now: the card where it stands, the picked rows, else the pill. */
const fromOf = (foot: PanelsFoot | null): 'card' | 'pill' | 'many' =>
  cardStands(foot) ? 'card' : foot?.kind === 'many' ? 'many' : 'pill';

/**
 * What stands at the foot once the part on top of it closes: the card under it, Safety under what was
 * drawn from it, else nothing.
 */
const footUnder = (foot: PanelsFoot): PanelsFoot | null => {
  if (foot.kind === 'draw') return { kind: 'safety' };
  if (!('from' in foot)) return null;
  return foot.from === 'pill' ? null : { kind: foot.from };
};

/** A part opened at the foot; `null` for any other event. */
function footOpened(state: PanelsStepState, event: PanelsStepEvent): PanelsStepState | null {
  const from = fromOf(state.foot);
  switch (event.type) {
    case 'open_card':
      return {
        ...state,
        foot: { kind: 'card' },
        card: { ...PANEL_CARD_START, on: event.on },
        hand: null,
      };
    case 'open_way_up':
      return {
        ...state,
        foot: { kind: 'way_up', from: from === 'card' ? 'card' : 'pill' },
        card: { ...state.card, page: 'offer' },
      };
    case 'open_cut':
      return { ...state, foot: { kind: 'cut' }, hand: null };
    case 'open_why': {
      const { on, at, reachM } = event;
      return { ...state, foot: { kind: 'why', on, at, reachM }, hand: null };
    }
    case 'open_way':
      return { ...state, foot: { kind: 'way' }, hand: null };
    case 'open_rows':
      return { ...state, foot: { kind: 'rows' } };
    case 'open_many':
      return { ...state, foot: { kind: 'many' }, hand: null };
    case 'open_add':
      return { ...state, foot: { kind: 'add', ...ADD_START, way: event.way }, hand: null };
    case 'add_choose': {
      const { foot } = state;
      if (foot?.kind !== 'add') return state;
      return { ...state, foot: { ...foot, ...addChosen(foot, event.to) } };
    }
    case 'open_safety':
      return { ...state, foot: { kind: 'safety' }, hand: null };
    case 'draw_safety':
      return { ...state, foot: { kind: 'draw', what: event.what }, hand: null };
    case 'pick_safety':
      return { ...state, foot: { kind: 'item', item: event.item }, hand: null };
    case 'open_picker': {
      const picker = { ...PICKER_START, picked: event.picked };
      return { ...state, foot: { kind: 'picker', picker, from, row: event.row } };
    }
    case 'close': {
      if (state.foot === null) return state;
      // The picked rows go with the box that picks them.
      const hand = state.foot.kind === 'many' ? null : state.hand;
      return { ...state, foot: footUnder(state.foot), hand };
    }
    case 'reset':
      return state.foot === null && state.hand === null
        ? state
        : { ...state, foot: null, card: PANEL_CARD_START, hand: null };
    default:
      return null;
  }
}

/** The step after an event: total, and the same object where nothing changed. */
export function panelsStepAfter(state: PanelsStepState, event: PanelsStepEvent): PanelsStepState {
  if (isRowHandEvent(event)) {
    const hand = rowHandAfter(state.hand, event);
    // A row taken in hand has the foot: the line that stood there goes.
    const foot = hand !== null && footGivesWay(state.foot) ? null : state.foot;
    return hand === state.hand && foot === state.foot ? state : { ...state, hand, foot };
  }
  const opened = footOpened(state, event);
  if (opened !== null) return opened;
  if (event.type === 'fill_fact') return { ...state, filled: filledAfter(state.filled, event) };
  const { foot } = state;
  const card = cardAfter(state.card, event);
  if (card !== state.card) return { ...state, card };
  if (foot?.kind !== 'picker' || !isPickerEvent(event)) return state;
  const picker = pickerAfter(foot.picker, event);
  return picker === foot.picker ? state : { ...state, foot: { ...foot, picker } };
}
