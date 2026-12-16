import type {
  GroundPoint,
  SteelBuildStep,
  SteelJoint,
  SteelPartGroup,
  SteelPartName,
  SteelViewKind,
  SteelWalkFloor,
} from '@heliogrid/domain';
import type { SteelPartsDrawn } from './steel-drawn';
import type { WalkCounted } from './steel-walks-view';

/**
 * The views of the Structure step's steel (`T-M05-005`): Parts, the leg plan as a view on the 3D, how it
 * is built, the walk under the panels, and what the customer sees. Each stands alone at the foot and
 * leaves by its own word; none of them prints or saves anything but the two acts named here (a row
 * raised from the walk, a tape start tapped on the plan), each one Undo step.
 */

/** One line of Parts: a part, its size as the trade writes it, and how many. */
export interface SteelPartLine {
  readonly part: SteelPartName;
  /** Never translated: `C 70 × 40 × 15 × 2.0`, `150 × 150 × 5`, `M12 × 300`; `null` with none. */
  readonly size: string | null;
  /** How many, or how much in `unit`; `null`: not known here, for the frame maker or the engineer to give. */
  readonly count: number | null;
  readonly unit: 'm' | 'm²' | 'm³' | 'L' | null;
}

export interface SteelPartsGroup {
  readonly group: SteelPartGroup;
  readonly lines: readonly SteelPartLine[];
}

/**
 * The price of the whole bars to buy, for a reader with the catalog's price right; the page never asks
 * for it without that right, and then Parts holds no price at all.
 */
export type SteelPrice =
  | { readonly kind: 'asking' }
  /** The amount and the rate, as the server wrote them in the company's currency. */
  | {
      readonly kind: 'priced';
      readonly amount: string;
      readonly ratePerKg: string;
      readonly kg: number;
    }
  /** The price book has no price for a kg of steel. */
  | { readonly kind: 'no_rate' }
  /** No connection: every count stands, never an old price. */
  | { readonly kind: 'offline' }
  | { readonly kind: 'failed'; readonly retry: () => void };

export interface SteelPartsView {
  /** Steel and aluminium in the frames, small parts in. */
  readonly kg: number;
  /** Whole bars to buy, their length, and how much of them is left over, 0–1. */
  readonly bars: number;
  readonly barM: number;
  readonly leftOver: number;
  /** The kilos the yard sells: whole steel bars, pieces longer than a bar, small parts. */
  readonly buyKg: number;
  readonly groups: readonly SteelPartsGroup[];
  /** Each walkway's own parts (grating, stringers, brackets, rails), by its number. */
  readonly walks: readonly WalkCounted[];
  /** `null`: the reader has no right to prices. */
  readonly price: SteelPrice | null;
}

/** A point on the roof, east and north of the pin, `upM` over the ground. */
export interface SteelPoint extends GroundPoint {
  readonly upM: number;
}

/** One length the tape measures on the leg plan. */
export interface SteelPlanSize {
  readonly a: SteelPoint;
  readonly b: SteelPoint;
  readonly metres: number;
  /**
   * `along` the wall from the corner, `in` from the wall, `on` past the wall's end from the last leg
   * the wall reaches ("9 + 2.47"), `diagonal` to square the row.
   */
  readonly kind: 'along' | 'in' | 'on' | 'diagonal';
  /** The leg it ends at, by its number on the plan; for `on`, the leg it is measured from too. */
  readonly leg: number;
  readonly from?: number;
}

/** The leg plan of one table: its tape corner, each leg's distances from it, and the start block. */
export interface SteelPlanView {
  /** The table, by its place in the maker's answer. */
  readonly row: number;
  /** The tables a person steps through, and this one's place among them. */
  readonly at: number;
  readonly of: number;
  /** Where the tape starts, by its letter; `null` where no two walls meet near the table. */
  readonly corner: { readonly letter: string; readonly at: SteelPoint } | null;
  readonly sizes: readonly SteelPlanSize[];
  readonly legs: readonly { readonly n: number; readonly at: SteelPoint }[];
  /** The block set first, every other levelled to it with a string line; `null` with no block. */
  readonly start: {
    readonly n: number;
    readonly at: SteelPoint;
    readonly mm: number | null;
  } | null;
  /** No two walls meet near this table: a person taps two points for the tape to start. */
  readonly taps: boolean;
  /** The first point tapped, while the second is awaited. */
  readonly tapped: GroundPoint | null;
}

/** One step of how the steel is built. */
export interface SteelBuildView {
  readonly step: SteelBuildStep;
  /** Its place among the steps this roof has, from 0. */
  readonly at: number;
  readonly of: number;
  /** How many parts it puts up (the panels' step: how many panels), and the section most are cut from. */
  readonly count: number;
  readonly size: string | null;
  /** Each joint it tightens: its bolt, and the torque of the pack's table (`null`: the maker's value). */
  readonly tightens: readonly {
    readonly joint: SteelJoint;
    /** As it is bought: `M12 × 30, SS 304`. */
    readonly bolt: string;
    readonly n: number;
    readonly nm: number | null;
  }[];
  /** Days a block cast on site cures before steel stands on it; for the blocks' step alone. */
  readonly cureDays: number | null;
  /** The blocks cut the floor's waterproof coat here: restoring it is by others. `null`: no coat said. */
  readonly coatCuts: number | null;
  /** Play walks on through the steps by itself, until the last. */
  readonly playing: boolean;
}

/** The walk under the panels. */
export interface SteelWalkView {
  /** The free height to the lowest steel over the floor under the table walked under, m. */
  readonly freeM: number | null;
  /** The free height the market's subsidy asks under a walk-under frame; `null`: it asks none. */
  readonly askedM: number | null;
  /** *Raise this row*, by this much: a walk-under row under the asked height; `null` with none. */
  readonly raiseM: number | null;
}

/** What the views give the bar and the foot. */
export interface SteelViewsScreen {
  readonly parts: SteelPartsView | null;
  readonly plan: SteelPlanView | null;
  readonly build: SteelBuildView | null;
  readonly walk: SteelWalkView | null;
  /** Show the customer: every kilo, price and button hides until × Back. */
  readonly customer: boolean;
  /** Some table stands on legs a person can walk among: the walk is offered under More. */
  readonly walkable: boolean;
  /** What the scene draws differently while a view stands; `null`: the step's own look. */
  readonly drawn: SteelViewDrawn | null;
  readonly moves: SteelViewMoves;
}

export interface SteelViewMoves {
  readonly open: (view: SteelViewKind) => void;
  /** The plan's other tables, one at a time. */
  readonly planStep: (by: 1 | -1) => void;
  /** A tap on the roof while the plan asks two points: the tape's start, then its way. */
  readonly planTap: (at: GroundPoint) => void;
  readonly buildStep: (by: 1 | -1) => void;
  /** Play, or pause it. */
  readonly buildPlay: () => void;
  /** The walk: the row under the eye raised to the asked height, one Undo step. */
  readonly raise: () => void;
}

/** The camera a view takes over from the studio's own while it stands. */
export type SteelCamera =
  /** Straight down on a table, its rows across the screen. */
  | {
      readonly kind: 'down';
      readonly middle: SteelPoint;
      readonly alongM: number;
      readonly acrossM: number;
      /** The way along its rows, radians anticlockwise from east. */
      readonly turn: number;
    }
  /** The eye 1.65 m over the floor, looking along the rows; it walks where a tap lands, inside the walls. */
  | {
      readonly kind: 'walk';
      readonly eye: SteelPoint;
      /** How high the eye stands over the floor, wherever it walks. */
      readonly eyeM: number;
      readonly look: SteelPoint;
      readonly floors: readonly SteelWalkFloor[];
      /** The free height's mark: from the floor up to the lowest steel. */
      readonly free: {
        readonly a: SteelPoint;
        readonly b: SteelPoint;
        readonly metres: number;
      } | null;
    };

/** What the scene draws differently while a view stands. */
export interface SteelViewDrawn {
  /** Glass in the step; solid in the walk and for the customer; none while the build has not reached them. */
  readonly panels: 'glass' | 'solid' | 'none';
  /** How it is built: the steps done in zinc, the step shown lit in the studio blue. */
  readonly build: { readonly done: SteelPartsDrawn; readonly lit: SteelPartsDrawn } | null;
  readonly camera: SteelCamera | null;
  /** The leg plan's tape lengths, on the roof. */
  readonly plan: SteelPlanView | null;
}
