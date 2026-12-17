import type {
  GroundPoint,
  ModelPoint,
  SightAt,
  SteelUse,
  SteelWalk,
  WALK_GUARDS,
  WALK_PIECES,
  WALK_UPS,
  WalkCount,
  WalkEdgeFall,
  WalkFault,
  WalkFix,
  WalkId,
  WalkKindFit,
  WalkKindName,
  WalkMadeName,
  WalkOffersLook,
  WalkStart,
  WalkWhere,
  WalkWhy,
} from '@heliogrid/domain';
import type { WalksLine } from './steel-walks-line';

/**
 * What the Structure step shows of its walkways (`T-M05-005`): the paths it
 * offers, one walkway's choices, drawing one by hand, pulling its ends and corners, and the one line at
 * the top that names a rail the rule asks or the legs an engineer sizes. Every change is one Undo step.
 */

/** What stands at the foot while the walkways are open. */
export type WalksSheet =
  /** The paths offered, each ticked or not. */
  | { readonly kind: 'offers' }
  /** One walkway's choices. */
  | { readonly kind: 'one'; readonly walk: WalkId }
  /** *Draw your own*: taps along the roof. */
  | { readonly kind: 'draw' }
  /** Its ends and corners, pulled; split; joined. */
  | { readonly kind: 'shape'; readonly walk: WalkId };

export interface WalkOfferView {
  readonly key: string;
  readonly why: WalkWhy;
  readonly rows: readonly number[];
  readonly lengthM: number;
  readonly freeM: number | null;
  /** The gap is narrower than a busy walkway: "Only 0.78 m free here". */
  readonly narrow: boolean;
  readonly brings: number;
  readonly ticked: boolean;
  /** The market's way in from the roof door: its width and the rule's source (CEA 2023 in India). */
  readonly wayIn: {
    readonly widthM: number;
    readonly rails: boolean;
    readonly source: string;
  } | null;
  /** A way in out of a door or a hatch: "From the roof door"; any other starts at a way up. */
  readonly door: boolean;
  readonly kind: WalkKindName;
  readonly made: WalkMadeName | 'own';
  readonly widthM: number;
  readonly heightM: number | null;
  readonly fix: WalkFix;
  /** Seen beside a two-sided roof's ridge: the top path. */
  readonly ridge: boolean;
}

export interface WalksOffersView {
  readonly look: WalkOffersLook;
  /** Offered by itself with the first steel: *Not now* stands in place of *Draw your own*. */
  readonly first: boolean;
  readonly offers: readonly WalkOfferView[];
  /** Panels of the rows, in reach of the first walkway, and of all ticked; the reach, a start value. */
  readonly panels: number;
  readonly inFirst: number;
  readonly inAll: number;
  readonly reachM: number;
  /** How often people come; `null` until asked. */
  readonly use: SteelUse | null;
  readonly start: WalkStart;
  /** Raised walkways offered: their rails both sides with closed ends, and stairs or a ladder up. */
  readonly raised: { readonly rails: boolean; readonly up: 'stairs' | 'ladder' } | null;
  /** The market names no walkway rule: "Check your country's rule". */
  readonly noRule: boolean;
  /** Nothing to offer: every row is in reach. */
  readonly none: boolean;
  /** Worked out again for the walkways as they stand now: the old list stands, *Add* waits. */
  readonly refreshing: boolean;
  /** The walkways the design has, listed from More over what is still offered: each opens its sheet. */
  readonly walks: readonly WalkListed[];
}

/** A walkway the design has, as the list from More names it. */
export interface WalkListed {
  readonly id: WalkId;
  readonly number: number;
  readonly kind: WalkKindName;
  /** Where it runs, as it was offered. */
  readonly where: WalkWhere;
}

/** An edge of a walkway as its sheet offers it. */
export type WalkEdgeChoice = 'none' | 'rail' | 'toe' | 'lifeline';

export interface WalkOneView {
  readonly id: WalkId;
  /** As people count it: walkway 1, 2… */
  readonly number: number;
  readonly kind: WalkKindName;
  /** The kinds that fit this roof first; the rest behind *Other kinds*, each with its reason. */
  readonly kinds: readonly WalkKindFit[];
  readonly made: WalkMadeName | { readonly own: string; readonly kgM2: number };
  readonly mades: readonly WalkMadeName[];
  readonly widthM: number;
  /** The start widths: occasional use, and busy. */
  readonly widths: { readonly rare: number; readonly busy: number };
  readonly heightM: number | null;
  readonly fixes: readonly WalkFix[];
  readonly fix: WalkFix;
  readonly edges: {
    readonly left: WalkEdgeChoice;
    readonly right: WalkEdgeChoice;
    readonly start: 'none' | 'rail';
    readonly end: 'none' | 'rail';
  };
  /** A side that runs beside the Panels step's rail uses it. */
  readonly guarded: { readonly left: boolean; readonly right: boolean };
  readonly up: {
    readonly kind: (typeof WALK_UPS)[number];
    readonly guard: (typeof WALK_GUARDS)[number];
    readonly gate: boolean;
  } | null;
  /** From this climb a ladder takes a guard, and the rule that says so; `null` where no rule is known. */
  readonly guardFrom: { readonly fromM: number; readonly source: string } | null;
  /** Where it runs, as it was offered. */
  readonly where: WalkWhere;
  readonly count: WalkCount;
  readonly faults: readonly WalkFault[];
  readonly slope: {
    readonly deg: number;
    readonly cleats: boolean;
    readonly steps: boolean;
    readonly railBeside: boolean;
  };
  /** *This walkway · All walkways*: the next change goes to every walkway. */
  readonly all: boolean;
  readonly many: number;
  /** On brackets from the legs: the legs carry it, and an engineer sizes them. */
  readonly onLegs: boolean;
}

export interface WalkShapeView {
  readonly id: WalkId;
  readonly number: number;
  readonly corners: number;
  readonly lengthM: number;
  /** The walkways it joins at a T, by number. */
  readonly joins: readonly number[];
  /** The point last pressed: *Split here* cuts there. */
  readonly at: number | null;
  /** *Split here* was pressed: the piece between is asked. */
  readonly splitting: boolean;
  readonly canAdd: boolean;
}

export interface WalksDrawing {
  readonly points: number;
  readonly lengthM: number;
}

export interface WalksMoves {
  /** More, *Walkways*. */
  readonly open: () => void;
  readonly tick: (key: string) => void;
  /** *Add these*: the ticked paths, one Undo step; from More the list stays, naming them. */
  readonly addTicked: () => void;
  /** The raised offer's rails and way up. */
  readonly raisedRails: (on: boolean) => void;
  readonly raisedUp: (up: 'stairs' | 'ladder') => void;
  /** *Not now* on the first offer: it waits in All steel. */
  readonly notNow: () => void;
  readonly close: () => void;
  /** "How often do people clean, and for how long?" */
  readonly setUse: (use: SteelUse) => void;
  /** *Draw your own*. */
  readonly draw: () => void;
  /** A tap on the roof: a point of the walkway drawn, or a walkway picked. `false` where it took none. */
  readonly tapAt: (sight: SightAt) => boolean;
  readonly drawBack: () => void;
  readonly drawDone: () => void;
  readonly pick: (walk: WalkId) => void;
  readonly kind: (kind: WalkKindName) => void;
  readonly made: (made: WalkMadeName) => void;
  readonly own: (own: {
    readonly name: string;
    readonly kgM2: number;
    readonly widthM: number;
  }) => void;
  readonly width: (metres: number) => void;
  readonly height: (metres: number) => void;
  readonly fix: (fix: WalkFix) => void;
  readonly edge: (side: 'left' | 'right', choice: WalkEdgeChoice) => void;
  /** One end, or both, closed with a rail or left open. */
  readonly end: (end: 'start' | 'end' | 'both', closed: boolean) => void;
  readonly up: (kind: (typeof WALK_UPS)[number] | null) => void;
  readonly all: (all: boolean) => void;
  /** Its ends and corners, from its sheet. */
  readonly shape: () => void;
  /** A press on an end or a corner; `to` while it is pulled; `null` to let go and keep it. */
  readonly press: (index: number) => void;
  readonly pull: (index: number, to: GroundPoint) => void;
  readonly letGo: () => void;
  /** A point set at once, from the keys: one Undo step. */
  readonly pointTo: (index: number, to: GroundPoint) => void;
  /** A call or a notice in the middle of a pull: the point goes back where it was. */
  readonly putBack: () => void;
  readonly cornerAdd: () => void;
  readonly split: () => void;
  readonly piece: (piece: (typeof WALK_PIECES)[number]) => void;
  readonly remove: () => void;
  /** *Add a rail* on the line at the top. */
  readonly addRail: () => void;
  /** × on the line at the top: that rail's line rests for the rest of the visit. */
  readonly hideLine: () => void;
}

/** A walkway's parts as the scene draws them, each in its own material's colour. */
export interface WalkDrawn {
  readonly id: string;
  readonly look: 'grating' | 'pads' | 'pavers' | 'path' | 'steps';
  readonly made: WalkMadeName | 'own';
  /** The walking surface's middle at each point, and the roof floor under it. */
  readonly line: readonly ModelPoint[];
  readonly floor: readonly number[];
  readonly widthM: number;
  readonly rails: {
    readonly left: boolean;
    readonly right: boolean;
    readonly start: boolean;
    readonly end: boolean;
    readonly toeLeft: boolean;
    readonly toeRight: boolean;
    readonly heightM: number;
  };
  /** Where it is carried, under the walking surface: its own posts reach `downM` to the floor; a bracket on a leg, 0. */
  readonly posts: readonly { readonly at: ModelPoint; readonly downM: number }[];
  readonly up: {
    readonly kind: (typeof WALK_UPS)[number];
    readonly at: ModelPoint;
    readonly downM: number;
    readonly cage: boolean;
  } | null;
  readonly picked: boolean;
  /** Offered, not added: drawn as glass. */
  readonly offer: boolean;
}

export interface WalksDrawn {
  readonly walks: readonly WalkDrawn[];
  /** The ends and corners of the walkway being shaped, and where it joins another at a T. */
  readonly handles: readonly {
    readonly index: number;
    readonly at: ModelPoint;
    readonly join: boolean;
  }[];
  /** The points tapped so far while drawing one. */
  readonly draft: readonly ModelPoint[] | null;
}

export const NO_WALKS_DRAWN: WalksDrawn = { walks: [], handles: [], draft: null };

export interface WalksScreen {
  readonly open: WalksSheet | null;
  readonly offers: WalksOffersView | null;
  /**
   * The offers sheet open while its list is not in: worked out still (a skeleton), or it could not be
   * (said, with *Try again*); `null` otherwise.
   */
  readonly waiting: 'asking' | { readonly failed: () => void } | null;
  readonly one: WalkOneView | null;
  readonly shape: WalkShapeView | null;
  readonly drawing: WalksDrawing | null;
  /** The line at the top; `null` with none, or while a sheet is open. */
  readonly line: WalksLine | null;
  /** The walkways the design has. */
  readonly count: number;
  /** The walkway offer put off with *Not now* waits in All steel: said once at its head. */
  readonly later: boolean;
  readonly editable: boolean;
  readonly moves: WalksMoves;
}

/** A walkway's count, by the number it is named by: Parts and the engineer's list read it. */
export interface WalkCounted {
  readonly number: number;
  readonly count: WalkCount;
  /** What it is made of, and whether a lifeline runs along it: the engineer's list says what they ask. */
  readonly made: SteelWalk['made'];
  readonly lifeline: boolean;
  /** The fall at each edge, the roof's edge and the wall there (`walkEdgesOf`). */
  readonly edges: readonly WalkEdgeFall[];
}
