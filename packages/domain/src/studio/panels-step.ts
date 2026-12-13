import type { PanelFacts } from './panels';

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

/** What stands at the foot of the step; with nothing open, its pill does. */
export type PanelsFoot = { readonly kind: 'picker'; readonly picker: PanelPickerState };

export interface PanelsStepState {
  readonly foot: PanelsFoot | null;
  /** The numbers a person filled in for a panel here, by the panel's key: this design's copy alone. */
  readonly filled: Readonly<Record<string, Partial<PanelFacts>>>;
}

export const PANELS_STEP_START: PanelsStepState = { foot: null, filled: {} };

export type PanelsStepEvent =
  /** The picker, with the design's panel picked on it. */
  | { readonly type: 'open_picker'; readonly picked: string | null }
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
  | { readonly type: 'close' }
  /** The step left: nothing is open. What was filled in stays for this opening of the design. */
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

/** The step after an event: total, and the same object where nothing changed. */
export function panelsStepAfter(state: PanelsStepState, event: PanelsStepEvent): PanelsStepState {
  switch (event.type) {
    case 'open_picker':
      return {
        ...state,
        foot: { kind: 'picker', picker: { ...PICKER_START, picked: event.picked } },
      };
    case 'close':
    case 'reset':
      return state.foot === null ? state : { ...state, foot: null };
    case 'fill_fact':
      return { ...state, filled: filledAfter(state.filled, event) };
    default: {
      if (state.foot === null) return state;
      const picker = pickerAfter(state.foot.picker, event);
      return picker === state.foot.picker ? state : { ...state, foot: { ...state.foot, picker } };
    }
  }
}
