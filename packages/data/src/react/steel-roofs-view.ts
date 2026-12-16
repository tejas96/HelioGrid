import type {
  CardFrame,
  FloorSaid,
  PergolaRain,
  ReadKind,
  ReadyAsk,
  ReadyNone,
  ReadyOff,
  ReadyWord,
  RoofMaterial,
  RoofName,
  SightAt,
  SteelCardNote,
  SteelFloor,
  SteelFrameSheet,
  SteelMakerFrame,
  SteelTiedWhy,
} from '@heliogrid/domain';
import type { SteelChangeView } from './steel-change-view';
import type { SteelTurnedView } from './steel-rails-view';
import type { SteelShown } from './steel-sizes-view';
import type { SteelTapView } from './steel-taps-view';
import type { MakerTyped } from './use-steel-makers';

/**
 * What the Structure step's card shows for every roof, and the sheets its questions open (`T-M05-005`):
 * each kind of roof a line with its own frames, the question
 * that comes first, the floor, the legs that met a thing, and the four more frames' own sheets.
 */

export type { SteelChangeView } from './steel-change-view';
/** The section a frame is pictured by: its legs' (a frame on weights or on the roof, its rails'). */
export type { SteelShown } from './steel-sizes-view';

/** A ready frame on the card: its name, weight and legs, and what its roof says of it. */
export interface SteelTile {
  readonly ready: CardFrame;
  readonly size: SteelShown | null;
  readonly kg: number | null;
  readonly legs: number | null;
  readonly lightest: boolean;
  readonly picked: boolean;
  /** Why it stands grey; a grey frame is never picked. */
  readonly off: ReadyOff | null;
  /** The question it asks first, and whether its yes waits for the answer. */
  readonly ask: ReadyAsk | null;
  readonly waits: boolean;
  /** Its honest words: "Not on the purlins: MNRE asks it", "Needs the panels turned". */
  readonly says: readonly ReadyWord[];
  /** The maker could not make its steel: "Could not make this one", never a bone that waits. */
  readonly failed: boolean;
  /** A company frame's tile (*Saved*): its id, its typed name, the signed limits the roof passes. */
  readonly own: { readonly id: string; readonly name: string; readonly past: number } | null;
}

/** One kind of roof on the card: its picked frame and that frame's numbers. */
export interface SteelCardLine {
  readonly key: string;
  readonly material: RoofMaterial;
  /** Its first roof's name. */
  readonly roof: RoofName | null;
  readonly panels: number;
  readonly picked: CardFrame | null;
  /** The company frame picked on the line, by its name; `null`: a ready frame. */
  readonly name: string | null;
  readonly size: SteelShown | null;
  readonly kg: number | null;
  readonly legs: number | null;
  /** The roof takes no frame, and why. */
  readonly none: ReadyNone | null;
  /** One of the three questions without which no steel is drawn waits. */
  readonly blocked: boolean;
}

/** The question the card puts first, the most serious one of every line. */
export interface SteelCardAsk {
  readonly line: string;
  readonly ask: ReadyAsk;
  /** The yes waits for it; else the steel stands on a start value until it is answered. */
  readonly waits: boolean;
  /** The start value the steel stands on meanwhile, in the question's own unit; `null` with none. */
  readonly start: number | null;
}

/** The yes, and what it says. */
export type SteelYes =
  /** One kind of roof: *Use this steel*, *Use these rails*, *Use the in-roof kit*… */
  | { readonly kind: 'use'; readonly ready: CardFrame }
  /** Several: *Use both*, *Use all 3*. */
  | { readonly kind: 'all'; readonly lines: number }
  /** A roof holds no steel: the yes is for the other one. */
  | { readonly kind: 'for'; readonly material: RoofMaterial }
  /** Rail-less on upright panels: they turn in Panels first. */
  | { readonly kind: 'turn' };

/** A maker's system picked on the card: its own words in place of the frames. */
export interface SteelKitView {
  readonly ready: SteelMakerFrame;
  /** The maker the company typed; `null`: none yet, or its list is not in (`read`). */
  readonly maker: string | null;
  /**
   * The company's frames are being read, are in, or could not be read (*Try again*: `makersAgain`).
   * Only once they are in does a missing maker say "add one first".
   */
  readonly read: ReadKind;
  readonly floor: SteelFloor | null;
  readonly line: string;
}

export interface SteelCardView {
  readonly panels: number;
  readonly lines: readonly SteelCardLine[];
  /** The line whose frames stand open; `null`: the lines stand, one a kind of roof. */
  readonly open: SteelCardLine | null;
  /** The open line's frames. */
  readonly tiles: readonly SteelTile[];
  /** Every note of the steel picked, the most serious first. */
  readonly notes: readonly SteelCardNote[];
  readonly first: SteelCardAsk | null;
  /** The code its start sizes come from (`MNRE 318/17/2024`); `null`: the app's own sizes. */
  readonly code: string | null;
  /** The code's wind of the place, in km/h, each band; `null` where it is not known here. */
  readonly windKmh: readonly number[] | null;
  /** Block feet start tied into the slab, and why. */
  readonly tied: SteelTiedWhy | null;
  /**
   * The storm facts are not in, so feet start plain until they are: still asked, or the weather could
   * not be read (*Try again*: `moves.weatherAgain`). `null` once they are in.
   */
  readonly storm: 'asking' | 'failed' | null;
  /** The yes; `null`: no roof can take steel until a question is answered. */
  readonly yes: SteelYes | null;
  /** Every steel the yes takes is made, and no question it waits on is open. */
  readonly ready: boolean;
  /** A steel the yes takes could not be made: why the yes stands off (*Try again*: `moves.retry`). */
  readonly failed: boolean;
  /** The panels on the roofs and their kWp, said beside *Turn them in Panels*. */
  readonly turn: {
    readonly panels: number;
    readonly kwp: number | null;
    /** Its panel rows, by id: what turning lays again. */
    readonly rows: readonly string[];
    /** The same rows turned, by the Panels step's own layout; `null` until it is asked. */
    readonly turned: SteelTurnedView | null;
  } | null;
  readonly kit: SteelKitView | null;
  /** Over steel that stands: what it changes; `null` on the first card. */
  readonly change: SteelChangeView | null;
}

/** The values a question starts at where nothing is said yet, from the market's facts. */
export interface SteelAskStarts {
  readonly purlinsM: number;
  readonly raftersM: number;
  readonly ribM: number;
  readonly ribWideMm: number;
  readonly ribMostMm: number;
  readonly sheetMm: number;
  readonly sheetLeastMm: number;
  readonly slabMm: number;
  readonly tileMm: number;
  readonly cobaMm: number;
  readonly beamsM: number;
  readonly stoneBeamsM: number;
}

/** A question's sheet. */
export interface SteelAskView {
  readonly ask: ReadyAsk;
  readonly line: string;
  readonly material: RoofMaterial;
  readonly roof: RoofName | null;
  /** What was said of the roof's floor so far. */
  readonly floor: SteelFloor | null;
  readonly starts: SteelAskStarts;
  /** The panel's clamp range from its manual, where its facts carry it. */
  readonly clamp: { readonly fromMm: number | null; readonly toMm: number | null };
  /** No steel stands on this roof until it is answered. */
  readonly blocks: boolean;
}

/** The floor's sheet: one roof at a time. */
export interface SteelFloorView {
  readonly roofs: readonly {
    readonly id: string;
    readonly roof: RoofName | null;
    readonly material: RoofMaterial;
  }[];
  readonly roof: string;
  readonly material: RoofMaterial;
  readonly floor: SteelFloor | null;
  /** A fall a person sets starts at 1 in this. */
  readonly fallStart: number;
  readonly starts: SteelAskStarts;
}

/** What a leg met, as the line says it. */
export type FeetThing = 'drain' | 'opening' | 'edge' | 'joint' | 'thing';

/** The legs that met a thing on the floor, of the design's own steel. */
export interface SteelThingsView {
  /** Lines moved off a thing: how many, the first one's thing and how far. */
  readonly moved: {
    readonly lines: number;
    readonly thing: FeetThing;
    readonly byM: number;
  } | null;
  /** A leg with no free place: the first, and how many. */
  readonly stuck: {
    readonly legs: number;
    readonly thing: FeetThing;
    readonly beam: boolean;
  } | null;
}

/** A pergola's sheet. */
export interface SteelPergolaView {
  readonly spanM: number;
  readonly rain: PergolaRain;
  /** The free height under its lowest steel; `null` while it is worked out. */
  readonly headM: number | null;
  /** The free height asked: 2.10 m, or the subsidy's 2.44 m. */
  readonly askedM: number;
  /** *Raise it*, by this much; `null` with nothing to raise. */
  readonly raiseM: number | null;
}

/** Rail-less points with no rib. */
export interface SteelRibsView {
  readonly rangeMm: number | null;
  readonly points: number;
  /** Points still with no rib after *Fit to the ribs*. */
  readonly after: number;
  readonly slideM: number;
  /** A rib or a lap is tapped on every roof these points stand on: the rest repeat from it. */
  readonly ribTapped: boolean;
}

export interface SteelRoofMoves {
  readonly pickOn: (line: string, ready: CardFrame) => void;
  readonly openLine: (line: string | null) => void;
  readonly openAsk: (line: string, ask: ReadyAsk) => void;
  /** An answer of the open question, said of every roof of its line: one Undo step. */
  readonly answer: (said: FloorSaid) => void;
  /** An answer given on the card itself (a cable frame's pull, the weights), for a line by its key. */
  readonly sayOn: (line: string, said: FloorSaid) => void;
  readonly like: (material: RoofMaterial) => void;
  /**
   * The beams' spacing, one Undo step: the first beam and their run stay as tapped, else they run along
   * the roof's first edge from its first corner.
   */
  readonly beams: (everyM: number) => void;
  readonly clampRange: (fromMm: number, toMm: number) => void;
  /** *I have a lab paper*: its number, and the roof read as fibre cement. */
  readonly labPaper: (number: string) => void;
  /** *Plan a new metal sheet*: the roof becomes one in this design. */
  readonly newSheet: (line: string) => void;
  readonly openMaker: (ready: SteelMakerFrame) => void;
  readonly addMaker: (typed: MakerTyped) => void;
  /** The company's frames read again, after they could not be read. */
  readonly makersAgain: () => void;
  readonly openFloor: () => void;
  readonly floorRoof: (roof: string) => void;
  readonly floorSaid: (said: FloorSaid) => void;
  readonly openFrame: (frame: SteelFrameSheet) => void;
  readonly pergolaSaid: (change: { readonly spanM?: number; readonly rain?: PergolaRain }) => void;
  readonly raise: () => void;
  readonly fitRibs: () => void;
  /** To the Panels step, where the rows are turned, closed up or moved with its own acts. */
  readonly toPanels: () => void;
  /** *Show*: the first moved leg, picked on the steel. */
  readonly lookFeet: () => void;
  readonly feetSeen: () => void;
  /** *Put a beam over it*: one Undo step. */
  readonly beamOver: () => void;
  /** Taps on the 3D mark this of the floor, over the sheet open now; *Done* (`close`) comes back to it. */
  readonly openTap: (tap: SteelTapView['tap']) => void;
  /** A tap on the map while taps run: `true` while they run, whether it landed on a roof or not. */
  readonly tapAt: (sight: SightAt) => boolean;
  /**
   * Undo while taps run: the first of a line that waits goes, `true`; `false` where nothing waits, so
   * the design's own Undo takes the last tap kept.
   */
  readonly tapBack: () => boolean;
}

/** The card's questions and sheets, and their acts. */
export interface SteelRoofsScreen {
  readonly ask: SteelAskView | null;
  readonly floor: SteelFloorView | null;
  readonly maker: {
    readonly ready: SteelMakerFrame;
    readonly adding: boolean;
    readonly failed: boolean;
    /** The market's pack has the rail a maker's frame stands on; without it nothing can be kept. */
    readonly addable: boolean;
  } | null;
  readonly feet: SteelThingsView | null;
  readonly pergola: SteelPergolaView | null;
  readonly ribs: SteelRibsView | null;
  /** Taps on the 3D, while a kind runs; `null` while none does. */
  readonly tap: SteelTapView | null;
  /** More's items: a pergola and points with no rib stand in the steel chosen. */
  readonly more: { readonly pergola: boolean; readonly ribs: boolean };
  readonly moves: SteelRoofMoves;
}
