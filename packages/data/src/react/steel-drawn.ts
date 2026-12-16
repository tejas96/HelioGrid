import type { SteelSize } from '@heliogrid/domain';
import { NO_WALKS_DRAWN, type WalksDrawn } from './steel-walks-view';
import { NO_WEATHER_DRAWN, type WeatherDrawn } from './weather-view';

/**
 * What the scene draws of the steel (`T-M05-005`, §12): every bar and small part the maker made, as
 * its typed lists, each part keeping its table, line, end and kind, so a pick and a size mark read the
 * same part the eye sees. Only the lists the page reads are named here: the maker's own answer is one
 * of these, and the page never reaches the kernel that makes it.
 */

/** A list of whole numbers, as the maker packs it: codes, places in another list, counts. */
export type WholeList = Uint8Array | Uint16Array | Uint32Array;
/** A list of points or lengths, three numbers a point. */
export type FloatList = Float32Array | Float64Array;

/** The bars: one place in each list, the points three numbers each (east, north, up from the pin). */
export interface SteelBarsDrawn {
  readonly count: number;
  /** The maker's kind of each bar, by its code. */
  readonly kind: WholeList;
  /** Into `sizes`; past its end: no section of its own (a shield strip). */
  readonly size: WholeList;
  readonly from: FloatList;
  readonly to: FloatList;
  /** The way the section's height stands. */
  readonly up: FloatList;
  /** The table each bar belongs to, its line and its end. */
  readonly row: WholeList;
  readonly line: WholeList;
  readonly end: WholeList;
}

/** The small parts. */
export interface SteelSpotsDrawn {
  readonly count: number;
  readonly kind: WholeList;
  /** Into `feet` for a block, a plate or a cap; else the maker's own key. */
  readonly key: WholeList;
  readonly at: FloatList;
  readonly up: FloatList;
  readonly along: FloatList;
  /** How long it is along `along`, m; 0 for its own size. */
  readonly long: FloatList;
  readonly row: WholeList;
  readonly line: WholeList;
  readonly end: WholeList;
}

export interface SteelPartsDrawn {
  readonly sizes: readonly Pick<SteelSize, 'shape' | 'h' | 'b' | 't' | 'lip'>[];
  readonly feet: readonly {
    readonly sizeMm: readonly [number, number, number];
    readonly plateMm: readonly [number, number, number];
  }[];
  readonly bars: SteelBarsDrawn;
  readonly spots: SteelSpotsDrawn;
  /** Each table's range of bars and of small parts. */
  readonly rows: readonly {
    readonly bars: readonly [number, number];
    readonly spots: readonly [number, number];
  }[];
}

/** How the page draws a small part: a block, a plate, a bolt, a clamp, or any other small piece. */
export type SpotFamily = 'block' | 'plate' | 'bolt' | 'clamp' | 'small';

export interface SteelDrawn {
  /** The Structure step is in hand: the panels go to glass and the house under the roof fades. */
  readonly here: boolean;
  /** The steel to draw; `null` with none. */
  readonly made: SteelPartsDrawn | null;
  /** How each kind of small part is drawn, by the maker's code. */
  readonly families: readonly SpotFamily[];
  /** An offer before its yes, in blue glass; or the design's own steel, in zinc. */
  readonly look: 'offer' | 'steel';
  /** A new offer rises from the floor once (450 ms, less motion: a fade); the same one never again. */
  readonly rise: string | null;
  /** The panel rows the steel stands under: their plain legs step aside. */
  readonly rows: ReadonlySet<string>;
  /** The weather view's play on the roofs, while it is open. */
  readonly weather: WeatherDrawn;
  /** The walkways, the paths offered, and the one being shaped or drawn. */
  readonly walks: WalksDrawn;
  /**
   * Where a picked purlin may hold its panels (`M10`): on each panel of its row, metres up from the
   * panel's own low edge; `null` with no purlin picked.
   */
  readonly zones: {
    readonly row: string;
    readonly zones: readonly (readonly [number, number])[];
  } | null;
  /** The rows *Show* lit after the panels changed while the step was away (`E34`); `null` with none. */
  readonly lit: SteelPartsDrawn | null;
}

export const NO_STEEL_DRAWN: SteelDrawn = {
  here: false,
  made: null,
  families: [],
  look: 'steel',
  rise: null,
  rows: new Set(),
  weather: NO_WEATHER_DRAWN,
  walks: NO_WALKS_DRAWN,
  zones: null,
  lit: null,
};
