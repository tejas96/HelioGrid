import type { Plane } from './roof-cuts';
import type { LegEnd, PartId, SteelBolt, SteelFoot, SteelFrameId, SteelSize } from './steel';
import type { SteelNote } from './steel-maker-notes';

export type { SteelClash, SteelNote } from './steel-maker-notes';

/**
 * What the steel maker gives (`T-M05-005`): every bar and every small part of the rows, as typed
 * arrays the page draws with one instanced mesh a shape and a worker hands over without a copy. Each
 * maker of a frame — the tilted frame, the weights frame, the sloped roofs' frames — writes through
 * the one set of emitters here, so a new kind of part never changes this shape.
 *
 * A world point is east, north and up, in metres from the pin, as everywhere in the studio.
 */

/** A point or a way in the world. */
export type V3 = readonly [number, number, number];

export const plus3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const minus3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times3 = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot3 = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const length3 = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const unit3 = (a: V3): V3 => times3(a, 1 / (length3(a) || 1));
export const raised3 = (a: V3, up: number): V3 => [a[0], a[1], a[2] + up];
/** A way laid flat: its east and north, made one long. */
export const flat3 = (a: V3): V3 => unit3([a[0], a[1], 0]);

/** Straight up. */
export const UP: V3 = [0, 0, 1];

/**
 * The bars, each code its place in this list. A code never changes once given: a new kind goes at the
 * end. `long` is a long bar of a sideways row lying on the legs; `rail` a short rail up its tilt;
 * `cross` a brace front to back on one line; `knee` a walk-under frame's short brace. The kinds after
 * `shield` are the sloped roofs' (`steel-maker-roof.ts`).
 */
export const STEEL_BAR_KINDS = [
  'leg',
  'rafter',
  'purlin',
  'long',
  'rail',
  'brace',
  'cross',
  'knee',
  'beam',
  'base',
  'rod',
  'shield',
  'roof_rail',
  'short_rail',
  'under_rail',
  'cable',
  'post',
] as const;
export type SteelBarKind = (typeof STEEL_BAR_KINDS)[number];

/**
 * The small parts, coded as the bars are. The kinds after `cap` are the sloped roofs', and a new kind
 * goes at the end: `lip_plate` is the plate welded over a C leg's lips where a brace meets its open side;
 * `hanger` a hanger bolt, `line_anchor` a cable frame's anchor, `no_rib` a rail-less clamp point with no
 * rib in its range (a mark, no part), `gutter` and `downpipe` a pergola's rain, as long as `long`.
 * An in-roof kit's `flashing` runs `long` along its block's edge.
 */
export const STEEL_SPOT_KINDS = [
  'plate',
  'block',
  'anchor',
  'bolt',
  'cleat',
  'splice',
  'mid',
  'end',
  'panel_bolt',
  'mat',
  'earth',
  'cap',
  'hook',
  'bracket',
  'seam_clamp',
  'screw',
  'roof_foot',
  'flashing',
  'tray',
  'lip_plate',
  'hanger',
  'line_anchor',
  'no_rib',
  'gutter',
  'downpipe',
] as const;
export type SteelSpotKind = (typeof STEEL_SPOT_KINDS)[number];

const BAR_CODE = new Map<SteelBarKind, number>(STEEL_BAR_KINDS.map((kind, code) => [kind, code]));
const SPOT_CODE = new Map<SteelSpotKind, number>(
  STEEL_SPOT_KINDS.map((kind, code) => [kind, code]),
);
export const barKindOf = (code: number): SteelBarKind | null => STEEL_BAR_KINDS[code] ?? null;
export const spotKindOf = (code: number): SteelSpotKind | null => STEEL_SPOT_KINDS[code] ?? null;
export const barCodeOf = (kind: SteelBarKind): number => BAR_CODE.get(kind) ?? 0;
export const spotCodeOf = (kind: SteelSpotKind): number => SPOT_CODE.get(kind) ?? 0;

/** The bars a person could stand under: not the legs, the posts or what lies on the floor. */
export const OVERHEAD_BARS: ReadonlySet<number> = new Set(
  (['rafter', 'purlin', 'long', 'rail', 'brace', 'cross', 'knee', 'beam', 'rod'] as const).map(
    barCodeOf,
  ),
);

/** No line, no key: the part stands on no leg line, or has no section, foot or bolt of its own. */
export const NO_LINE = 0xffff;
export const NO_KEY = 0xffff;

declare const SIZE_KEY: unique symbol;
declare const FOOT_KEY: unique symbol;
declare const BOLT_KEY: unique symbol;
/** A section's place in `made.sizes`: only the emitters give one, or a part's own list reads it back. */
export type SizeKey = number & { readonly [SIZE_KEY]: true };
/** A foot's place in `made.feet`. */
export type FootKey = number & { readonly [FOOT_KEY]: true };
/** A bolt's place in `made.bolts`. */
export type BoltKey = number & { readonly [BOLT_KEY]: true };

/** A bar's section, as its list holds it; `NO_KEY` for a bar with none. */
export const barSizeKey = (bars: SteelBars, i: number): SizeKey => bars.size[i] as SizeKey;
/** A small part's own bolt, as its list holds it; `NO_KEY` for a part with none. */
export const spotBoltKey = (spots: SteelSpots, i: number): BoltKey => spots.bolt[i] as BoltKey;

const END_CODES: Readonly<Record<Exclude<LegEnd, 'middle'>, number>> = {
  front: 1,
  back: 2,
  top: 3,
};
const FIRST_MIDDLE = 4;
/** A leg's end as one small number: none, front, back, top, then each middle from the front. */
export const legEndCode = (end: LegEnd | null, mid = 0): number =>
  end === null ? 0 : end === 'middle' ? FIRST_MIDDLE + mid : END_CODES[end];
/** The end a code names; `null` for none. */
export function legEndOf(code: number): { readonly end: LegEnd; readonly mid: number } | null {
  if (code >= FIRST_MIDDLE) return { end: 'middle', mid: code - FIRST_MIDDLE };
  const end = (['front', 'back', 'top'] as const)[code - 1];
  return end === undefined ? null : { end, mid: 0 };
}

/** One table's lines and what a screen reads of it. */
export interface SteelRowMade {
  /** The panel rows of this table, the one that leads first (a table of two ways holds two). */
  readonly rows: readonly string[];
  /** Its place in the rows of the answer: the `row` of each of its parts. */
  readonly index: number;
  /** The frame it is made on, by id. */
  readonly frame: SteelFrameId;
  readonly bars: readonly [number, number];
  readonly spots: readonly [number, number];
  /** Each leg line, metres along the row from its first panel edge, in order; on a tent, side 0's. */
  readonly lines: readonly number[];
  /** The hand's id of each line, where a hand wrote them down. */
  readonly ids: readonly (PartId | null)[];
  /** Distances between neighbouring lines of one run. */
  readonly spans: readonly number[];
  readonly legs: number;
  /** The lowest steel over the floor under it, m; `null` with no steel. */
  readonly lowestM: number | null;
  readonly notes: readonly SteelNote[];
}

/** Every bar, one place in each list (the points are three numbers each). */
export interface SteelBars {
  readonly count: number;
  readonly kind: Uint8Array;
  /** Into `sizes`; `NO_KEY`: no section (a shield strip, a sag rod). */
  readonly size: Uint16Array;
  readonly from: Float32Array;
  readonly to: Float32Array;
  /**
   * The way the section's height stands. A section with an open side (a C's lips, a U, a Z, a hat, an
   * angle) opens toward `(to − from) × up`: a purlin's toward the top of the slope, so water runs out.
   */
  readonly up: Float32Array;
  /** Its length, worked out before the points were cut to 32 bits: the saw reads this. */
  readonly long: Float32Array;
  /** The table, by its place in the answer: a site has no size ceiling, so 32 bits. */
  readonly row: Uint32Array;
  readonly line: Uint16Array;
  readonly end: Uint8Array;
}

/** Every small part. */
export interface SteelSpots {
  readonly count: number;
  readonly kind: Uint8Array;
  /**
   * Into `feet` for a plate, a block or a cap; into `bolts` for a bolt or an anchor; into `sizes` for
   * a joint plate (the section it joins) and a cleat (the angle it is cut from); else `NO_KEY`.
   */
  readonly key: Uint16Array;
  readonly at: Float32Array;
  /** The way its top looks, and the way its long side runs. */
  readonly up: Float32Array;
  readonly along: Float32Array;
  /** How long it is along `along`, m: a block that joined its neighbour is longer; 0 for none. */
  readonly long: Float32Array;
  /** An end clamp: −1 or 1, the side its panel lies on along `along`; else 0. */
  readonly side: Int8Array;
  /**
   * Into `bolts`: the bolt the part's joint is fastened with — a person's, where they set one for its
   * place; `NO_KEY` for a part no bolt holds (a mat, a plate, an earth point).
   */
  readonly bolt: Uint16Array;
  readonly row: Uint32Array;
  readonly line: Uint16Array;
  readonly end: Uint8Array;
}

/** All the steel of the rows asked. */
export interface SteelMade {
  readonly sizes: readonly SteelSize[];
  readonly feet: readonly SteelFoot[];
  readonly bolts: readonly SteelBolt[];
  readonly bars: SteelBars;
  readonly spots: SteelSpots;
  readonly rows: readonly SteelRowMade[];
}

/** The lists a worker hands over with its answer, never copied. */
export const steelMovedOf = ({ bars, spots }: SteelMade): ArrayBuffer[] =>
  [bars, spots].flatMap((list) =>
    Object.values(list).flatMap((value) =>
      ArrayBuffer.isView(value) ? [value.buffer as ArrayBuffer] : [],
    ),
  );

/** A small part as an emitter takes it; the ways default to straight up and none. */
export interface SpotMore {
  readonly long?: number;
  readonly side?: number;
  readonly key?: SizeKey | FootKey | BoltKey;
  readonly bolt?: BoltKey;
  readonly line?: number;
  readonly end?: number;
}

/**
 * The emitters every maker writes through. `row` names the table the next parts belong to; each
 * emitter gives the part's place in its list.
 */
export interface SteelPieces {
  row(index: number): void;
  bar(
    kind: SteelBarKind,
    size: SteelSize | null,
    from: V3,
    to: V3,
    up: V3,
    line?: number,
    end?: number,
  ): number;
  spot(kind: SteelSpotKind, at: V3, up: V3, along: V3, more?: SpotMore): number;
  footKey(foot: SteelFoot): FootKey;
  boltKey(bolt: SteelBolt): BoltKey;
  sizeKey(size: SteelSize): SizeKey;
  /** How many bars and spots stand so far: a table's range starts here. */
  counts(): { readonly bars: number; readonly spots: number };
  /** Drops every part made since `counts` gave `to`: a table its maker failed on leaves none behind. */
  backTo(to: { readonly bars: number; readonly spots: number }): void;
  made(rows: readonly SteelRowMade[]): SteelMade;
}

/** A point of a list of points, three numbers each. */
export const pointOf = (list: Float32Array, i: number): V3 => [
  list[3 * i] as number,
  list[3 * i + 1] as number,
  list[3 * i + 2] as number,
];

/**
 * One side of a table, as every maker reads it: its low-left corner on the panels' back (the low
 * edge, at the row's first panel edge), the ways along the row, up the tilt and out of the glass, and
 * the surface under it.
 */
export interface SteelTable {
  readonly corner: V3;
  readonly a: V3;
  readonly u: V3;
  readonly n: V3;
  readonly deck: Plane;
}

/** A place of a table: `x` along from its first panel edge, `s` up from its low edge, `h` out of the back. */
export const placeOn = (table: SteelTable, x: number, s: number, h = 0): V3 =>
  plus3(table.corner, plus3(times3(table.a, x), plus3(times3(table.u, s), times3(table.n, h))));

/** A section's height and width, in metres. */
export const sizeH = (size: SteelSize): number => size.h / 1000;
export const sizeB = (size: SteelSize): number => size.b / 1000;
