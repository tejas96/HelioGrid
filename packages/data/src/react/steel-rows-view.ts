import type {
  BoltSize,
  FootKind,
  PartScope,
  RoofName,
  SteelBolt,
  SteelJoint,
  SteelPurlinCount,
  SteelTiedWhy,
} from '@heliogrid/domain';
import type { SteelShown } from './steel-roofs-view';
import type { SteelBracesWay, SteelFeetChoice, SteelRowsMoves } from './steel-rows-moves-view';
import type { SteelNumberView } from './steel-sizes-view';

/**
 * What the Structure step shows of the changes by hand to rows, joints and feet (`T-M05-005`, §5, §13,
 * `M09`–`M15`, `M18`, `M20`, `E03`, `E04`, `E11`, `E12`, `E24`, `E29`): each sheet's numbers, its scope
 * switch, and the acts on a picked part that is no leg. Lengths are metres and sizes mm; the page
 * writes them in the reader's units.
 */

/** The switch pinned above *Undo* and *Done*: its choices, the one on, and the rows *All* reaches. */
export interface SteelScopeView {
  readonly scopes: readonly PartScope[];
  readonly on: PartScope;
  /** How many rows *All rows* changes. */
  readonly rows: number;
  /** Rows with a change of their own that *All rows* leaves as it is: "1 keeps yours". */
  readonly keep: number;
}

/** A length of a sheet, as `StudioSteelNumber` takes it. */
export type SteelLengthView = Pick<
  SteelNumberView,
  'metres' | 'hand' | 'min' | 'max' | 'slideMin' | 'slideMax'
>;

/** A row's sheet (`M09`), or the rows picked in All steel (`E12`). */
export interface SteelRowSheetView {
  readonly table: number;
  /** The row's number as the list says it ("Row 6"), and its panels. */
  readonly name: number;
  readonly panels: number;
  /** Rows picked in All steel, each changed on its own; `null`: this row alone. */
  readonly picked: number | null;
  readonly span: SteelLengthView;
  /** What the spacing makes: how many pairs of legs, and how far apart; `null` while it is made. */
  readonly apart: { readonly pairs: number; readonly apartM: number } | null;
  readonly end: SteelLengthView;
  /** Purlins under each panel, and whether one fewer or one more may stand; `null` for a row with none. */
  readonly purlins: {
    readonly n: SteelPurlinCount;
    readonly fewer: boolean;
    readonly more: boolean;
  } | null;
  readonly braces: SteelBracesWay;
  readonly shield: boolean;
  /** A row's legs are written down by hand: a new spacing asks *Space them again* or *Keep my legs*. */
  readonly lines: boolean;
  /** The switch; `null` for rows picked, which each take the change. */
  readonly scope: SteelScopeView | null;
}

/** A bolt of a joint (`M11`): what it joins, and the bolt as it stands there. */
export interface SteelBoltLine {
  readonly joint: SteelJoint;
  readonly bolt: SteelBolt;
}

/** One bolt open to change (`M20`): the sizes and lengths it is offered in, and how many. */
export interface SteelBoltOpen {
  readonly joint: SteelJoint;
  readonly bolt: SteelBolt;
  readonly sizes: readonly BoltSize[];
  readonly longs: readonly number[];
  readonly most: number;
}

/** The bolts of a joint (`M11`), and one open (`M20`). */
export interface SteelJointView {
  readonly bolts: readonly SteelBoltLine[];
  /** A clamp's bolt is tightened to this, the one value the panel makers share; `null`: not at this joint. */
  readonly clampNm: number | null;
  readonly open: SteelBoltOpen | null;
  readonly scope: SteelScopeView;
}

/** A block size offered (`M12`), mm, with its own weight. */
export interface SteelBlockChoice {
  readonly mm: readonly [number, number, number];
  readonly kg: number;
  readonly on: boolean;
}

/** What a leg stands on (`M12`), bolts and the slab (`M13`). */
export interface SteelFeetView {
  readonly kind: FootKind;
  /** The three feet of a slab; empty where the leg stands on another floor (a mat, a roof's own foot). */
  readonly choices: readonly SteelFeetChoice[];
  readonly blocks: readonly SteelBlockChoice[];
  /** Bars a tied block takes into the slab. */
  readonly tiedBars: number;
  /** The slab the bolts go into, on bolts: its thickness (`null`: not said), the start, and the bolt's depth. */
  readonly slab: {
    readonly mm: number | null;
    readonly startMm: number;
    readonly has: 'cables' | 'hollows' | null;
    readonly depthMm: number;
    readonly anchorMm: number;
    readonly sharePct: number;
  } | null;
  /** Its roof, by id: the slab is said of its floor. */
  readonly roof: string;
  /** Blocks on the roof and their weight; on bolts, how many and how much longer the legs are. */
  readonly count: { readonly feet: number; readonly kg: number | null; readonly longerM: number };
  /** Feet start tied, and why (§7.1). */
  readonly tied: SteelTiedWhy | null;
  readonly scope: SteelScopeView;
}

/** A row in All steel (`E11`). */
export interface SteelRowLine {
  readonly table: number;
  readonly name: number;
  readonly panels: number;
  readonly legs: number;
  readonly kg: number | null;
  /** Changed by hand. */
  readonly changed: boolean;
  readonly size: SteelShown | null;
}

/** All steel, rows grouped by roof (`E11`), and the rows picked (`E12`). */
export interface SteelRowsView {
  readonly groups: readonly {
    readonly roof: RoofName | null;
    readonly rows: readonly SteelRowLine[];
  }[];
  readonly count: number;
  /** Rows changed by hand: *All automatic* asks first how many it takes back. */
  readonly changed: number;
  /** Rows ticked; `null`: the list picks one row at a time. */
  readonly picked: readonly number[] | null;
  /** The row lit on the roof and in the list. */
  readonly lit: number | null;
}

/** A floor that falls to its drain (`E03`). */
export interface SteelSlopeView {
  readonly roof: string;
  /** 1 in this; `null`: taken as level. */
  readonly fallIn: number | null;
  readonly start: number;
  readonly min: number;
  readonly max: number;
  /** The front legs of the rows on it, shortest and longest; `null` while the steel is made. */
  readonly legsM: readonly [number, number] | null;
}

/** A row crossed by a slab joint, offered as two (`E04`). */
export interface SteelSplitView {
  readonly key: string;
  readonly row: string;
  /** Panels along the two halves. */
  readonly first: number;
  readonly second: number;
  readonly apartM: number;
}

/** What a picked part that is no leg offers at the foot (`M10`, `M14`, `M15`, `E24`, `E29`). */
export type SteelBarActs =
  /** A purlin: its place in the panel's clamp zone, *Add one*, *Joint* (its bolts), *Delete*. */
  | {
      readonly kind: 'purlin';
      readonly atM: number;
      /** Its pieces, in order along the row. */
      readonly lengths: readonly number[];
      /** Where a clamp may hold each panel, metres up from its own low edge, both ends. */
      readonly zones: readonly (readonly [number, number])[];
      readonly canDrop: boolean;
      /** The row's panels are bolted through their holes. */
      readonly bolted: boolean;
      /** The panel row its zones are drawn on. */
      readonly row: string;
    }
  /** A brace: on its bay or front to back on its line; *Copy* puts one in the next bay with none. */
  | { readonly kind: 'brace'; readonly way: 'along' | 'across'; readonly canCopy: boolean }
  /** A long bar's join: how far from a leg; *Delete* goes, moves on, or stays (`null`: a bar is that long). */
  | {
      readonly kind: 'join';
      readonly fromLegM: number;
      readonly drop: 'gone' | 'moved' | null;
      readonly heat: SteelHeatView | null;
      readonly barM: number;
    }
  /** A beam over a thing (`E29`): its two bolts at each leg. */
  | {
      readonly kind: 'beam';
      readonly bolt: SteelBolt;
      readonly canMove: readonly [boolean, boolean];
    }
  /** A lightning rod on its own foot (`E24`): its height and how far it stands from the row. */
  | {
      readonly kind: 'rod';
      readonly id: string;
      readonly heightM: number;
      readonly fromRowM: number | null;
    };

/** How much a row grows from the coldest night to steel in the sun (`M15`). */
export interface SteelHeatView {
  readonly lengthM: number;
  readonly growMm: number;
  readonly lowC: number;
  readonly sunC: number;
  /** A heat gap is due: the run is past the frame's longest, `runM`. */
  readonly due: boolean;
  readonly runM: number;
}

/** The changes by hand of rows, joints and feet, as the step shows them. */
export interface SteelRowsScreen {
  readonly row: SteelRowSheetView | null;
  readonly joint: SteelJointView | null;
  readonly feet: SteelFeetView | null;
  readonly rows: SteelRowsView | null;
  readonly slope: SteelSlopeView | null;
  /** A row crossed by a slab joint, while nothing else holds the foot. */
  readonly split: SteelSplitView | null;
  /** The acts of the picked part, where it is no leg. */
  readonly acts: SteelBarActs | null;
  /** A sheet of these holds the foot. */
  readonly open: boolean;
  /** The roof whose fall More opens (`E03`): the first with steel; `null` with none. */
  readonly slopeRoof: string | null;
  /** The design has a lightning rod: More shows it on its own foot (`E24`). */
  readonly rod: boolean;
  /** Rows with steel: what More says of All steel. */
  readonly rowsCount: number;
  /**
   * The card opened on steel that stands (`M18`): the rows a hand changed, whether the yes keeps them,
   * and *No steel*; `null` while the card offers the first steel.
   */
  readonly change: { readonly changed: number; readonly keep: boolean } | null;
  /** The bars of the row lit in All steel and of the rows picked there: the 3D draws them in blue. */
  readonly lit: readonly number[];
  readonly moves: SteelRowsMoves;
}
