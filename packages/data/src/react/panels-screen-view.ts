import type {
  PanelFilter,
  PanelNumber,
  PanelPickerPage,
  PanelPickerState,
  Read,
} from '@heliogrid/domain';
import type { PanelOffered } from './panel-kind-of';
import type { PanelMark } from './use-panel-catalog';

/**
 * The Panels step's view model (`T-M05-004`): what the screen draws and what each act does. The
 * screen renders it; every decision is made in `use-panels-step.ts` over domain's builders.
 */

/** A panel on the picker's shelf. */
export interface PanelCard extends PanelOffered {
  /**
   * How many fit on the design's roofs as they are laid now; `null` while it is worked out
   * (`counting`), for a panel whose size is not known, and on a roof so big that only the panel
   * picked is counted.
   */
  readonly fits: number | null;
  readonly counting: boolean;
  /** The size they make, as the screen shows a size; `null` with no count. */
  readonly kwp: number | null;
  /** Its watts, its length and its width are known: it can be laid. */
  readonly sized: boolean;
}

/** The picker: one shelf of panels to pick one from, its filter, and one panel's numbers. */
export interface PanelPicker {
  readonly state: PanelPickerState;
  /** The catalog's own read; where it failed the design's panel still stands on the shelf. */
  readonly read: Read<readonly PanelOffered[]>;
  readonly cards: readonly PanelCard[];
  /** The search or a filter is on. */
  readonly narrowed: boolean;
  readonly picked: PanelCard | null;
  /** How many panels the filter keeps, and how many there are; `null` until counted. */
  readonly matching: number | null;
  readonly whole: number | null;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  /** The marks a person may ask for; one no panel of the catalog carries rests. */
  readonly marks: readonly PanelMark[];
  /** The mark this customer's incentive asks for, so those panels come first; `null` for none. */
  readonly first: string | null;
  /** A mark net metering asks for that no panel of the catalog carries. */
  readonly unmarked: string | null;
  /** The technologies of the panels read so far, for the filter's chips. */
  readonly technologies: readonly string[];
  /** The picked panel's numbers the datasheet lacks, and those a person filled in here. */
  readonly missing: readonly PanelNumber[];
  readonly filled: readonly PanelNumber[];
}

/** The design's panels in one line: the pill at the foot. */
export interface PanelsTotal {
  readonly count: number;
  /** Their size, as the screen shows a size. */
  readonly kwp: number;
  /** The design's main panel, which the pill names. */
  readonly panel: PanelOffered | null;
}

export interface PanelsMoves {
  readonly openPicker: () => void;
  readonly pickPanel: (key: string) => void;
  readonly pickerPage: (page: PanelPickerPage) => void;
  readonly filter: (to: Partial<PanelFilter>) => void;
  readonly toggleFilter: () => void;
  readonly clearFilter: () => void;
  /** The phone's search box opens, or closes with its words let go. */
  readonly search: (open: boolean) => void;
  readonly morePanels: () => void;
  /** A number the datasheet lacks, typed: this design's copy, never the catalog's. */
  readonly fillFact: (fact: PanelNumber, value: number | null) => void;
  /** The panel picked is the one the step lays with. */
  readonly usePanel: () => void;
  /** A panel just added to the catalog is picked on the shelf. */
  readonly panelAdded: (key: string) => void;
  /** What could not be read or worked out is asked again. */
  readonly retry: () => void;
  readonly close: () => void;
  /** The phone's back and Esc; `false` with nothing open. */
  readonly back: () => boolean;
  /** Another step is taken: what is open here closes. */
  readonly leave: () => void;
}

export interface PanelsScreen {
  /** The Panels step is in hand. */
  readonly here: boolean;
  /** Something of the step stands open at the foot. */
  readonly footOpen: boolean;
  readonly picker: PanelPicker | null;
  readonly total: PanelsTotal;
  /** What the reader's role allows of the catalog: a panel of their own added, and its price. */
  readonly rights: { readonly adds: boolean; readonly prices: boolean };
  readonly moves: PanelsMoves;
}
