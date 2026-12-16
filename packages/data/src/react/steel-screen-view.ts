import type { CardFrame, SteelCardNote, StructureFoot } from '@heliogrid/domain';
import type { EngineerScreen, SteelFollowScreen } from './steel-follow-view';
import type { FramesScreen } from './steel-frames-view';
import type { SteelLegsScreen } from './steel-legs-view';
import type { SteelCardView, SteelRoofsScreen, SteelShown } from './steel-roofs-view';
import type { SteelRowsScreen } from './steel-rows-view';
import type { SteelNumberView, SteelSizesMoves, SteelSizesView } from './steel-sizes-view';
import type { SteelViewsScreen } from './steel-views-view';
import type { WalksScreen } from './steel-walks-view';
import type { WeatherScreen } from './weather-view';

// The card's own shapes live with the roofs' screens: one copy.
export type { SteelCardView, SteelShown, SteelTile } from './steel-roofs-view';

/**
 * What the Structure step shows (`T-M05-005`): its first card, its bar at rest, More, its notes, and
 * the one line it says while it has no steel. Numbers come from the steel maker in the worker; one the
 * maker has not answered yet is `null`, and its place waits.
 */

/** The steel at rest, in one line. */
export interface SteelBarView {
  /** The frame most rows stand on, and how many other frames the steel has. */
  readonly frame: CardFrame | null;
  readonly size: SteelShown | null;
  readonly others: number;
  readonly legs: number | null;
  readonly kg: number | null;
  /** Whole bars to buy, and their length. */
  readonly bars: number | null;
  readonly barM: number;
  /** Worked out again after a change: the last numbers stand, quiet, until the new ones are in. */
  readonly coming: boolean;
  /** Notes that wait under More. */
  readonly notes: number;
  /**
   * The blue button. Wiring is not a step a person works in yet, so it says *Done* and goes back to the
   * lead's designs, saved; the Wiring task makes it *Next: Wiring*.
   */
  readonly next: 'done';
}

/** What the step says while it has no steel to show. */
export type SteelSaid =
  /** No panels yet (`E06`). */
  | { readonly kind: 'no_panels' }
  /** The maker takes longer than a moment (`M01`). */
  | { readonly kind: 'making' }
  /** The maker failed (`E07`); the panels stay. */
  | { readonly kind: 'failed' }
  /** × on the first card: no steel, nothing saved (`M23`). */
  | { readonly kind: 'none'; readonly panels: number };

/** The places on the bar a later screen fills; each shows once its screen is there. */
export const STEEL_PLACES = ['sizes', 'parts', 'plan', 'weather'] as const;
export type SteelPlace = (typeof STEEL_PLACES)[number];

export interface SteelMoves {
  /** The card: *Choose steel*, or the steel's name on the bar. */
  readonly openCard: () => void;
  /** A frame picked on a line of the card, by the line's key. */
  readonly pick: (line: string, ready: CardFrame) => void;
  /** *Use this steel*: one Undo step. */
  readonly use: () => void;
  /** × on the card: with no steel, the design goes on without it, and nothing is saved. */
  readonly closeCard: () => void;
  readonly openMore: () => void;
  readonly openNotes: () => void;
  /** Done or × on what stands on top: what opened it comes back. */
  readonly close: () => void;
  readonly retry: () => void;
  readonly goWithout: () => void;
  /** *Back to Panels* where there are none yet. */
  readonly toPanels: () => void;
  /** One of the bar's places, once its screen is there. */
  readonly openPlace: (place: SteelPlace) => void;
  /** Out of the step: what is open closes. */
  readonly leave: () => void;
  /** The way back (Esc, the phone's back): closes what is open; `false` with nothing open. */
  readonly back: () => boolean;
}

/** More's own sheets: the company's frames, and the engineer's list. */
export interface SteelOwnMoves {
  readonly openOwn: (part: 'frames' | 'engineer') => void;
}

export interface SteelScreen {
  /** The Structure step is in hand. */
  readonly here: boolean;
  /** A part of the step stands at the foot over the bar: the card, More, the notes. */
  readonly footOpen: boolean;
  readonly foot: StructureFoot | null;
  /** The card; `null` while it is not shown. */
  readonly card: SteelCardView | null;
  /** The bar at rest; `null` with no steel, or while something holds the foot. */
  readonly bar: SteelBarView | null;
  /** More; `null` while it is closed. */
  readonly more: { readonly notes: number } | null;
  /** The notes, opened from the card or from More; `null` while closed. */
  readonly notes: readonly SteelCardNote[] | null;
  /** The one line said while there is no steel to show; `null` with none. */
  readonly said: SteelSaid | null;
  /** What waits for a person's look: the amber dot in the step list. */
  readonly toCheck: number;
  /** The reader may change the design: a reader who may not sees the steel alone. */
  readonly editable: boolean;
  /** The bar's places whose screens are there. */
  readonly places: readonly SteelPlace[];
  /** The step's acts, with those of the sizes, a picked part and More's own sheets. */
  readonly moves: SteelMoves & SteelSizesMoves & SteelOwnMoves;
  /** The weather of the place, while it stands at the foot. */
  readonly weather: WeatherScreen | null;
  /** *Sizes* on the bar is on. */
  readonly sizesOn: boolean;
  /** The sizes on the steel, and the picked part; `null` with Sizes off and nothing picked. */
  readonly sizes: SteelSizesView | null;
  /** A row's number open at the foot (`M24`); `null` while none is. */
  readonly number: SteelNumberView | null;
  /** Parts, the leg plan, how it is built, the walk and what the customer sees: the one open, and their acts. */
  readonly views: SteelViewsScreen;
  /** The card's questions, the floor, the legs that met a thing, and the four more frames' sheets. */
  readonly roofs: SteelRoofsScreen;
  /** The walkways: the paths offered, each one's choices, the line at the top. */
  readonly walks: WalksScreen;
  /** A picked leg: its acts, its pull, its sheets, and legs being placed. */
  readonly legs: SteelLegsScreen;
  /** A row's, a joint's and a foot's sheets, All steel, the floor's fall, a slab joint, a part's acts. */
  readonly hand: SteelRowsScreen;
  /** What changed while the step was away (`E34`): its one note, and the rows it names. */
  readonly follow: SteelFollowScreen;
  /** The company's own frames, while their sheet is open (`E20`, `E21`). */
  readonly frames: FramesScreen | null;
  /** The engineer's list, while it is open (`E25`). */
  readonly engineer: EngineerScreen | null;
}
