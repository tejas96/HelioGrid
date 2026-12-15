/**
 * `T-M05-005` — the steel a market's frames start from (§7.4 of the Structure plan): the sections it
 * carries with their weight a metre, the start sizes by the free height under the panels, the feet,
 * the bolts and their torque, and every other number the steel maker reads. A person changes each one
 * on the frame, and the value then counts as theirs; the frame keeps its own copy, so a pack revised
 * later moves no saved design. Every value has a default in the code (`STEEL_FACTS_DEFAULT`), so a
 * pack stored before it still opens. Lengths in metres, sections and plates in mm. A value marked
 * *ours, confirm* is the product's own start, no rule is cited for it, and an installer and an
 * engineer confirm it before the Structure step ships.
 */

/** A section's shape. Read as an open name: a later maker may carry another. */
export const STEEL_SHAPES = [
  'c',
  'u',
  'strut',
  'square',
  'box',
  'pipe',
  'angle',
  'z',
  'hat',
  'rail',
] as const;
export const STEEL_MATS = ['steel', 'aluminium'] as const;
export type SteelMat = (typeof STEEL_MATS)[number];
/** Hot-dip zinc after cutting, or ZAM sheet cut after its coat. */
export const STEEL_COATS = ['hot_dip', 'zam'] as const;
export type SteelCoat = (typeof STEEL_COATS)[number];
export const BOLT_SIZES = [8, 10, 12, 16] as const;
export type BoltSize = (typeof BOLT_SIZES)[number];
/** Stainless A2 (SS-304), or hot-dip zinc grade 8.8. */
export const BOLT_FINISHES = ['ss304', 'hdg88'] as const;
export type BoltFinish = (typeof BOLT_FINISHES)[number];
export const STEEL_JOINTS = [
  'leg_plate',
  'leg_rafter',
  'rafter_purlin',
  'brace',
  'clamp',
  'panel_bolt',
  'bar_join',
  'anchor',
] as const;
export type SteelJoint = (typeof STEEL_JOINTS)[number];

/** A section the market's steel comes in. Its weight is the maker's printed one, never a formula. */
export interface SteelSectionFact {
  /** The pack's own name for it, which the height bands name. */
  readonly key: string;
  readonly shape: string;
  readonly h: number;
  readonly b: number;
  readonly t: number;
  readonly lip?: number;
  readonly kgM: number;
  readonly mat: SteelMat;
  /** Printed on every paper; the strength class is the engineer's. */
  readonly grade: string;
  /** The table the size and its weight come from. */
  readonly source: string;
}

/** The start sizes up to a free height under the low edge; `null`: any height over the band before. */
export interface SteelHeightBand {
  readonly upToM: number | null;
  readonly leg: string;
  readonly rafter: string;
  readonly purlin: string;
  readonly brace: string;
  readonly plateMm: number;
}

/** A bolt as a frame starts it: its size, length in mm, how many a joint and its finish. */
export interface SteelBoltStart {
  readonly d: BoltSize;
  readonly long: number;
  readonly n: number;
  readonly finish: BoltFinish;
}

/** One line of a bolt maker's torque table. */
export interface SteelTorqueRow {
  readonly d: BoltSize;
  readonly finish: BoltFinish;
  readonly nm: number;
}

/** The numbers of §7.4 a frame copies in beside its own (`SteelFrame.rules`). */
export interface SteelRules {
  /** Legs along one rafter at most this far apart. */
  readonly rafterSpanM: number;
  /** A rafter passes its first and last purlin by this much. */
  readonly rafterPastM: number;
  /** A bay longer than this takes a sag rod. */
  readonly sagRodM: number;
  /** Braces from a leg this tall, in the first bay and every `braceEvery`th. */
  readonly braceFromM: number;
  readonly braceEvery: number;
  /** A run over the frame's `runM` is offered as two rows this far apart: two end clamps need it. */
  readonly splitGapM: number;
  /** Roof hooks apart. */
  readonly hookM: number;
  /** Rail feet apart over the purlins. */
  readonly railFootM: number;
  /** A walk-under frame's knee brace, down the leg and along the bar. */
  readonly kneeM: number;
  /** The least offcut the cut plan keeps as a piece. */
  readonly sawRestMm: number;
  /** Free height over a walkway (ISO 14122-2), one number for every screen, paper and check. */
  readonly headRoomM: number;
  /** The lowest panel edge, one number for every screen, paper and check. */
  readonly lowEdgeM: number;
}

/**
 * A market's rule for a walkway's edges (§7.6). Each number is the rule's own; a field the rule does
 * not name is `null`, and the studio then says so and assumes nothing.
 */
export interface WalkwayRule {
  /** The fall from which a rail is asked; 0: any fall; `null`: the rule asks by the edge alone. */
  readonly railFromM: number | null;
  /** Where the rule asks a rail by the distance to an edge instead. */
  readonly railNearEdgeM: number | null;
  readonly topRailM: { readonly least: number; readonly most: number | null };
  /** Over a fall this high, the top rail stands at least this high. */
  readonly topRailHigh: { readonly fallOverM: number; readonly leastM: number } | null;
  /** What a top rail holds at any point. */
  readonly topRailKg: number | null;
  /** The largest gap under the top rail; `halfway`: a mid rail halfway up. */
  readonly gapMostM: number | 'halfway' | null;
  readonly toeLeastM: number | null;
  /** The most a toe board stands clear of the floor. */
  readonly toeClearMostM: number | null;
  /** A ladder this high takes a cage or a fall-arrest line. */
  readonly ladderGuardFromM: number;
  /** Closer to a roof edge than this, a fall is measured to the ground. */
  readonly edgeFallToGroundM: number | null;
  /** The way in from the roof door to the rows, where the rule asks one at any height. */
  readonly wayIn: {
    readonly widthM: number;
    readonly rails: boolean;
    readonly source: string;
  } | null;
  readonly source: string;
}

export interface SteelMarketFacts {
  readonly sections: readonly SteelSectionFact[];
  /** In height order. */
  readonly bands: readonly SteelHeightBand[];
  /** Where the bands come from; `null`: HelioGrid's own start, not a code. */
  readonly bandsSource: string | null;
  /** Legs apart at most: a frame on the roof, and one people walk under. */
  readonly spanM: { readonly low: number; readonly walkUnder: number };
  readonly sagRodMm: number;
  /** The end that hangs past the last leg, as a share of a span, and the most. */
  readonly endShare: { readonly start: number; readonly most: number };
  /** Purlins hold the panel this share of its length from each end, give or take `slackMm`. */
  readonly clamp: { readonly share: number; readonly slackMm: number; readonly torqueNm: number };
  readonly foot: {
    /** Its J-bolts are the frame's `anchor` bolts. */
    readonly block: {
      readonly sizeMm: readonly [number, number, number];
      readonly concrete: string;
    };
    readonly tiedBars: { readonly n: number; readonly dMm: number; readonly deepMm: number };
    readonly raisedAboveSoilMm: number;
    readonly bolt: {
      readonly plateMm: readonly [number, number, number];
      readonly tallPlateMm: readonly [number, number, number];
      readonly anchor: SteelBoltStart;
    };
    /** A bolt reaches at most this share of the slab. */
    readonly slabDepthShare: number;
    /** Block sizes offered, the market's own first. */
    readonly blocksMm: readonly (readonly [number, number, number])[];
    /** Days a block cast on site cures before steel stands on it. */
    readonly cureDays: number;
  };
  readonly slots: {
    readonly legMm: readonly [number, number];
    readonly cleatMm: readonly [number, number];
  };
  readonly bolts: Readonly<Record<SteelJoint, SteelBoltStart>>;
  readonly torque: { readonly source: string; readonly rows: readonly SteelTorqueRow[] };
  readonly coat: SteelCoat;
  readonly zinc: { readonly um: number; readonly choicesUm: readonly number[] };
  readonly weld: string;
  /** The wind shield along each row's upper edge starts on. */
  readonly shield: boolean;
  /** A beam from leg to leg over a thing, by section key. */
  readonly beamOverThing: string;
  readonly weights: {
    readonly concrete: string;
    readonly airMm: { readonly least: number; readonly most: number };
  };
  readonly bar: { readonly m: number; readonly sawMm: number; readonly pieceLeastM: number };
  /** The longest run before a heat gap, by material, and the gap. */
  readonly heatGap: {
    readonly steelM: number;
    readonly aluminiumM: number;
    readonly gapMm: number;
  };
  readonly sheetRail: {
    readonly shortMm: number;
    readonly sheetLeastMm: number;
    readonly screws: number;
  };
  /** Where a sheet roof's purlin slider starts. */
  readonly sheetPurlinsM: number;
  /** A fall a person sets starts at 1 in this. */
  readonly fallIn: number;
  /** Kept from a skylight's or a hatch's edge: by a person's way, and by a foot. */
  readonly clearM: { readonly person: number; readonly foot: number };
  readonly cleaningReachM: number;
  readonly walkway: {
    /** Start width for occasional use, and for use past `busy`. */
    readonly widthM: number;
    readonly busyWidthM: number;
    readonly busy: { readonly days: number; readonly hours: number };
    readonly rule: WalkwayRule | null;
  };
  /** Wet soil on a roof garden, each 10 cm deep. */
  readonly soilKgM2Per10Cm: number;
  readonly rules: SteelRules;
  /** From this code wind, as from a cyclone near, every block foot starts tied. */
  readonly tieFromWindMs: number;
}
