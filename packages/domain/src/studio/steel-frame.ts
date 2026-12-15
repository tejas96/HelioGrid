import {
  BOLT_FINISHES,
  BOLT_SIZES,
  type BoltFinish,
  type BoltSize,
  STEEL_COATS,
  STEEL_JOINTS,
  STEEL_MATS,
  STEEL_SHAPES,
  type SteelCoat,
  type SteelJoint,
  type SteelMat,
  type SteelRules,
} from '../format/steel-facts';
import type { SetMetres, Stored, ValueSource } from './roof-parts';
import type { SteelFrameId } from './steel-ids';
import type { SetNumber, SetShare } from './steel-values';

/**
 * A frame of a design's steel (`T-M05-005`, §5): what holds its panels, the size of each part, the
 * feet, the bolts and every other number the maker used, copied in, so a market fact that changes
 * later moves nothing.
 */

/**
 * The ready frames a design may take (§7, §7.7), and a company's own. Read as an open name: ground
 * mounts, carports and solar tiles come with their own tasks.
 */
export const STEEL_READY = [
  'channel',
  'strut',
  'tube',
  'short_rail',
  'long_rail',
  'railless',
  'hook',
  'clamp',
  'flashed',
  'weights',
  'cable',
  'in_roof',
  'pergola',
  'own',
] as const;
export type SteelReady = Stored<(typeof STEEL_READY)[number]>;

/** How a panel is held: clamps on the purlins, or bolts through the panel's own holes. */
export const STEEL_HOLDS = ['clamps', 'bolts'] as const;
export type SteelHold = (typeof STEEL_HOLDS)[number];

/** The parts a frame names a size for. */
export const STEEL_FRAME_PARTS = ['leg', 'rafter', 'purlin', 'brace', 'rail'] as const;
export type SteelFramePart = (typeof STEEL_FRAME_PARTS)[number];
/** The parts a hand may size: those, and a beam from leg to leg over a thing. */
export const STEEL_PARTS = [...STEEL_FRAME_PARTS, 'beam'] as const;
export type SteelPart = (typeof STEEL_PARTS)[number];

// The vocabularies a market's pack names too: one copy, in the pack's facts.
export {
  BOLT_FINISHES,
  BOLT_SIZES,
  type BoltFinish,
  type BoltSize,
  STEEL_COATS,
  STEEL_JOINTS,
  STEEL_MATS,
  STEEL_SHAPES,
  type SteelCoat,
  type SteelJoint,
  type SteelMat,
  type SteelRules,
};

/** A section's shape. Read as an open name: a later maker may carry another. */
export type SteelShape = Stored<(typeof STEEL_SHAPES)[number]>;

/** A section of a part, in mm. */
export interface SteelSize {
  readonly shape: SteelShape;
  readonly h: number;
  readonly b: number;
  readonly t: number;
  readonly lip?: number;
  /** From the maker's table, never a formula (§7.4). */
  readonly kgM: number;
  readonly mat: SteelMat;
  /** `IS 2062`, `IS 4923`, `AA6063-T6`: printed on every paper; the strength class is the engineer's. */
  readonly grade: string;
  readonly setBy: ValueSource['setBy'];
}

export interface SteelBolt {
  readonly d: BoltSize;
  readonly long: number;
  readonly n: number;
  readonly finish: BoltFinish;
  /**
   * A bolt: the pack's torque table by size and finish. The joint `anchor` (resin and wedge anchors,
   * the J-bolt nuts of a block or a cap): the anchor maker's setting torque, or for a J-bolt the
   * block maker's or the engineer's value, typed with it, never the table (§7.2). `null`: "Tighten to
   * the maker's value".
   */
  readonly torqueNm: number | null;
}

/**
 * tied: a block tied into the slab with bars; raised: a garden block that rises above the soil. Read
 * as an open name: a ground mount brings its own.
 */
export const FOOT_KINDS = ['block', 'tied', 'bolt', 'raised', 'pile', 'mat', 'roof'] as const;
export type FootKind = Stored<(typeof FOOT_KINDS)[number]>;

export interface SteelFoot {
  readonly kind: FootKind;
  readonly sizeMm: readonly [number, number, number];
  readonly anchorMm: number;
  readonly plateMm: readonly [number, number, number];
  /** Tied: bars glued into the slab. */
  readonly bars?: { readonly n: number; readonly dMm: number; readonly deepMm: number };
  /** Raised: how far the block rises above the soil. */
  readonly aboveSoilMm?: number;
}

/** What a source names of a frame (§7.4): the source, the wind it names (`null`: none), and the rest. */
export interface SteelLimits {
  /** `MNRE 318/17/2024`, a maker's table, or `engineer`. */
  readonly source: string;
  readonly windMs: number | null;
  readonly lowM?: number;
  readonly spanM?: number;
  readonly panelLongM?: number;
  readonly tiltDeg?: number;
  readonly houseM?: number;
  readonly ground?: string;
  readonly edgeStrip?: boolean;
}

/**
 * How a maker's part is counted: a panel, a row, a metre of row; a metre of the block's top, side or
 * bottom edge; a metre of the roof's edge; each of the part marked `anchor`; or a roof. Read as an
 * open name: a part counted another way by a later studio is listed, not counted.
 */
export const MAKER_PART_PER = [
  'panel',
  'row',
  'row_m',
  'top_m',
  'side_m',
  'bottom_m',
  'edge_m',
  'anchor',
  'roof',
] as const;
export type MakerPartPer = Stored<(typeof MAKER_PART_PER)[number]>;

/**
 * A part of a maker's table, typed from its sheet. Counts round up once per roof: the part marked
 * `anchor` first (one part at most), then the parts counted per anchor.
 */
export interface MakerPart {
  readonly name: string;
  readonly per: MakerPartPer;
  readonly n: number;
  readonly anchor?: true;
}

export const PERGOLA_RAINS = ['gaps', 'gutter', 'sheet'] as const;
export type PergolaRain = (typeof PERGOLA_RAINS)[number];

/** Rail-less (§7.7): the bracket follows the roof material. */
export interface SteelRailless {
  /** Bracket and clamp over the sheet: the row's low edge. */
  readonly heightMm: SetNumber;
  /** From the bracket maker: 4, 4, 0. */
  readonly screws: { readonly rib: number; readonly crown: number; readonly seam: number };
  readonly ribMostMm: SetNumber;
  readonly sheetLeastMm: SetNumber;
  /** The seam clamp maker's torque. */
  readonly seamNm: SetNumber | null;
  /** Bonding jumper and cable clips a panel, from the bracket maker's sheet. */
  readonly parts: readonly MakerPart[];
}

/** A cable frame (§7.7): a maker's system, typed from its table. */
export interface SteelCable {
  readonly maker: string;
  readonly mostDeg: SetNumber;
  readonly kgM2: SetNumber;
  /** The anchor maker's least spacing between two anchors. */
  readonly anchorGapMm: SetNumber;
  readonly parts: readonly MakerPart[];
}

/** An in-roof kit (§7.7), typed from its sheet. */
export interface SteelInRoof {
  readonly maker: string;
  readonly leastDeg: SetNumber;
  /** Margin to hips, verges and ridge. */
  readonly edgeMm: SetNumber;
  /** The gap between panels the kit takes. */
  readonly joinMm: SetNumber;
  readonly panelMm: {
    readonly long: readonly [number, number];
    readonly short: readonly [number, number];
  };
  /** The row's low edge in the kit. */
  readonly lowMm: SetNumber;
  readonly parts: readonly MakerPart[];
}

/** A frame of the design. Every number the maker used is copied in. */
export interface SteelFrame {
  readonly id: SteelFrameId;
  readonly ready: SteelReady;
  readonly railless?: SteelRailless;
  readonly cable?: SteelCable;
  readonly inRoof?: SteelInRoof;
  /** §7.7. */
  readonly pergola?: {
    readonly spanM: SetMetres;
    readonly overhangM: SetMetres;
    readonly rain: PergolaRain;
    /** From the source in `limits`; `null`: "An engineer sizes the beams". */
    readonly beams: SteelSize | null;
  };
  /** The company frame it came from, by the `steel_frame` row's id. */
  readonly own?: string;
  readonly name?: string;
  /** What the frame's own source names (§7.4); every ready frame has one. */
  readonly limits: SteelLimits;
  readonly hold: SteelHold;
  readonly parts: Readonly<Record<SteelFramePart, SteelSize | null>>;
  readonly spanM: SetMetres;
  readonly endShare: SetShare;
  /** Typed as metres: wins over the share. */
  readonly endM?: SetMetres;
  /** Purlins under one tier of panels. */
  readonly purlins: 2 | 3 | 4;
  /** Where the purlins hold the panel, as a share of its length. */
  readonly clampShare: SetShare;
  /** MNRE 3.7 wind shield along each row's upper edge (§7.1). */
  readonly shield: boolean;
  readonly foot: SteelFoot;
  /** A weights frame: `null` until a maker's table or the engineer gives it (§7.1). */
  readonly ballast: { readonly kgEach: SetNumber; readonly count: number } | null;
  /** Rail support spacing in the middle and in the edge strip; `edgeM` `null`: the same everywhere. */
  readonly rail: { readonly everyM: SetMetres; readonly edgeM: SetMetres | null } | null;
  /** Slotted holes, width × length (§7.2). */
  readonly slots: {
    readonly legMm: readonly [number, number];
    readonly cleatMm: readonly [number, number];
  };
  readonly bolts: Readonly<Record<SteelJoint, SteelBolt>>;
  readonly rules: SteelRules;
  readonly coat: SteelCoat;
  readonly zincUm: number | null;
  readonly barM: SetMetres;
  readonly sawMm: number;
  /** The longest bar run before a heat gap. */
  readonly runM: SetMetres;
}
