import type { PanelWant, RoofChoice } from './panel-card';
import type { PanelFacts } from './panels';
import { isRowHandEvent, type RowHand, type RowHandEvent, rowHandAfter } from './row-hand';

/**
 * The Panels step's own state (`T-M05-004`): what stands at its foot and what is picked there. The
 * design's changes are `panels-edit.ts`'s; this holds only what the screen shows.
 */

/** The numbers of a panel a person may read and fill in, in the order a datasheet gives them. */
export const PANEL_NUMBERS = [
  'watt',
  'lengthMm',
  'widthMm',
  'vocV',
  'vmpV',
  'iscA',
  'impA',
  'tempCoeffVocPct',
  'tempCoeffPmaxPct',
  'weightKg',
  'warrantyYears',
] as const satisfies readonly (keyof PanelFacts)[];
export type PanelNumber = (typeof PANEL_NUMBERS)[number];

/** What a person may type for a number: wider than any panel sold, so a slip of a digit shows. */
export const PANEL_NUMBER_ENDS: Readonly<
  Record<PanelNumber, { readonly min: number; readonly max: number; readonly decimals: number }>
> = {
  watt: { min: 10, max: 1_000, decimals: 0 },
  lengthMm: { min: 200, max: 3_000, decimals: 0 },
  widthMm: { min: 200, max: 2_000, decimals: 0 },
  vocV: { min: 1, max: 400, decimals: 1 },
  vmpV: { min: 1, max: 400, decimals: 1 },
  iscA: { min: 0.1, max: 50, decimals: 2 },
  impA: { min: 0.1, max: 50, decimals: 2 },
  tempCoeffVocPct: { min: -1, max: -0.01, decimals: 3 },
  tempCoeffPmaxPct: { min: -1, max: -0.01, decimals: 3 },
  weightKg: { min: 1, max: 100, decimals: 1 },
  warrantyYears: { min: 1, max: 50, decimals: 0 },
};

/** What the picker keeps of the catalog's panels; a filter that is off leaves them all. */
export interface PanelFilter {
  /** The brand, the model or the watts typed. */
  readonly q: string;
  /** The least watts; `null` for any. */
  readonly wattMin: number | null;
  /** The technologies kept, by the catalog's names; none named keeps them all. */
  readonly technologies: readonly string[];
  /** The marks a panel must carry, every one of them. */
  readonly marks: readonly string[];
}

export const NO_PANEL_FILTER: PanelFilter = {
  q: '',
  wattMin: null,
  technologies: [],
  marks: [],
};

/** How many of the picker's filters are on, its search left out: the search shows its own words. */
export const panelFiltersOn = (filter: PanelFilter): number =>
  Number(filter.wattMin !== null) + filter.technologies.length + filter.marks.length;

/** The picker's pages: its shelf of panels, and one panel's numbers, to read or to fill in. */
export type PanelPickerPage = 'shelf' | 'numbers' | 'fill';

export interface PanelPickerState {
  readonly page: PanelPickerPage;
  /** The panel picked on the shelf, by its key; `null` while none is. */
  readonly picked: string | null;
  readonly filter: PanelFilter;
  /** The filter's rows are open over the shelf. */
  readonly filtering: boolean;
  /** On a phone, the search box has the head's place. */
  readonly searching: boolean;
}

/** The card that offers a layout, as a person has it now; nothing of it is saved until its yes. */
export interface PanelCardState {
  /** The one roof it lays, from that roof's own *Place*; `null`: every roof of the design. */
  readonly on: string | null;
  /** Its lines stand in the pictures' place. */
  readonly page: 'offer' | 'lines';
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
  want: null,
  typing: false,
  choices: {},
};

/** What stands at the foot of the step; with nothing open, its pill does. */
export type PanelsFoot =
  | { readonly kind: 'card' }
  /**
   * `from`: what opened it, which comes back once it closes. `row`: it picks another panel for that
   * one row; `null`, for what the step lays next.
   */
  | {
      readonly kind: 'picker';
      readonly picker: PanelPickerState;
      readonly from: 'card' | 'pill';
      readonly row: string | null;
    }
  /** The roof waits for a tap where people come up; `from` as above. */
  | { readonly kind: 'way_up'; readonly from: 'card' | 'pill' }
  /** The question over the panels that no longer fit. */
  | { readonly kind: 'cut' };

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
  /** The card opens on a fresh offer: for every roof, or for one of them alone. */
  | { readonly type: 'open_card'; readonly on: string | null }
  /** A choice for these roofs: how they hold their panels, how the rows lie, which sides are on. */
  | { readonly type: 'choose'; readonly roofs: readonly string[]; readonly to: RoofChoice }
  | { readonly type: 'want'; readonly want: PanelWant | null }
  | { readonly type: 'typing'; readonly on: boolean }
  | { readonly type: 'lines'; readonly open: boolean }
  | { readonly type: 'open_way_up' }
  | { readonly type: 'open_cut' }
  /** The picker, with the step's panel picked on it. */
  | {
      readonly type: 'open_picker';
      readonly picked: string | null;
      readonly row: string | null;
    }
  | { readonly type: 'pick_panel'; readonly key: string }
  | { readonly type: 'picker_page'; readonly page: PanelPickerPage }
  | { readonly type: 'filter'; readonly to: Partial<PanelFilter> }
  | { readonly type: 'toggle_filter' }
  /** The phone's search box opens, or closes with its words let go. */
  | { readonly type: 'search'; readonly open: boolean }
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

const PICKER_START: Omit<PanelPickerState, 'picked'> = {
  page: 'shelf',
  filter: NO_PANEL_FILTER,
  filtering: false,
  searching: false,
};

/** The picker after an act on it. */
function pickerAfter(picker: PanelPickerState, event: PanelsStepEvent): PanelPickerState {
  switch (event.type) {
    case 'pick_panel':
      return { ...picker, picked: event.key };
    case 'picker_page':
      return { ...picker, page: event.page };
    case 'filter':
      return { ...picker, filter: { ...picker.filter, ...event.to } };
    case 'toggle_filter':
      return { ...picker, filtering: !picker.filtering };
    case 'search':
      return {
        ...picker,
        searching: event.open,
        filter: event.open ? picker.filter : { ...picker.filter, q: '' },
      };
    default:
      return picker;
  }
}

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
    default:
      return card;
  }
}

/** The card stands at the foot, or waits under the part on top of it. */
export const cardStands = (foot: PanelsFoot | null): boolean =>
  foot?.kind === 'card' || (foot !== null && 'from' in foot && foot.from === 'card');

/** What opened the part that opens now: the card where it stands, else the pill. */
const fromOf = (foot: PanelsFoot | null): 'card' | 'pill' => (cardStands(foot) ? 'card' : 'pill');

/** What stands at the foot once the part on top of it closes. */
const footUnder = (foot: PanelsFoot): PanelsFoot | null =>
  'from' in foot && foot.from === 'card' ? { kind: 'card' } : null;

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
      return { ...state, foot: { kind: 'way_up', from }, card: { ...state.card, page: 'offer' } };
    case 'open_cut':
      return { ...state, foot: { kind: 'cut' }, hand: null };
    case 'open_picker': {
      const picker = { ...PICKER_START, picked: event.picked };
      return { ...state, foot: { kind: 'picker', picker, from, row: event.row } };
    }
    case 'close':
      return state.foot === null ? state : { ...state, foot: footUnder(state.foot) };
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
    return hand === state.hand ? state : { ...state, hand };
  }
  const opened = footOpened(state, event);
  if (opened !== null) return opened;
  if (event.type === 'fill_fact') return { ...state, filled: filledAfter(state.filled, event) };
  const { foot } = state;
  const card = cardAfter(state.card, event);
  if (card !== state.card) return { ...state, card };
  if (foot?.kind !== 'picker') return state;
  const picker = pickerAfter(foot.picker, event);
  return picker === foot.picker ? state : { ...state, foot: { ...foot, picker } };
}
