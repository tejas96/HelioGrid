import { savedPoint } from './ground';
import { savedTurnDeg } from './panel-places';
import { filledCells } from './panel-rows';
import type { PanelFacts, PanelRow } from './panels';
import type { SetMetres } from './roof-parts';
import type {
  SteelBolt,
  SteelBracesWord,
  SteelFoot,
  SteelFrame,
  SteelJoint,
  SteelPart,
  SteelSize,
} from './steel-frame';
import type { SteelFloor, SteelLand, SteelPergola, SteelUse, SteelWalk } from './steel-ground';
import type { PartId, SteelFrameId } from './steel-ids';
import { STEEL_LAID_LENGTH } from './steel-values';

export * from './steel-frame';
export * from './steel-ground';
export * from './steel-ids';
export * from './steel-values';

/**
 * The steel of a design (`T-M05-005`): the frames a person chose, what a hand changed on each row,
 * and what a person said of each roof's floor, its walkways and its pergolas. One optional key of the
 * design document; a design without it has no steel yet. Steel itself is worked out each time and
 * never stored: the design keeps the choice, and every number the maker used is copied into the
 * frame (`steel-frame.ts`). Every type of the steel is read from here.
 */

/**
 * A leg's place on its line: front, back, a middle one on a deep rafter (`mid` beside it says
 * which, 0 from the front), or the top leg east and west share.
 */
export const LEG_ENDS = ['front', 'middle', 'back', 'top'] as const;
export type LegEnd = (typeof LEG_ENDS)[number];

/** A leg line of a row, metres along it from its first panel edge, so it rides with the row. */
export interface SteelLine {
  readonly id: PartId;
  readonly at: number;
  readonly front?: number;
  readonly back?: number;
  /** Metres each foot slid along its rafter, middles front to back. */
  readonly mid?: readonly number[];
  /** A person put or pulled it. */
  readonly hand?: true;
}

/** Which part of a row a hand change names: a line and its end, or with no line the whole row. */
export interface SteelOnLine {
  readonly line?: PartId;
  readonly end?: LegEnd;
  readonly mid?: number;
}

export const BRACE_WAYS = ['along', 'across'] as const;
export type BraceWay = (typeof BRACE_WAYS)[number];

/**
 * What a hand changed on a row. A row nobody changed has none: the maker works out its lines each
 * time. The first change of a part that stands on a line (a leg, its foot, a bolt, a brace) writes
 * ALL lines of that row down, each with an id that never changes; every other change names the id.
 * So a wider bay, a longer row or a split can never make a change jump to another leg, and a page
 * with no maker can still follow the row (`steel-follow.ts`).
 */
export interface SteelHand {
  /** This row's own "at most" and how far its bars pass the last leg; only while `lines` is absent. */
  readonly spanM?: SetMetres;
  readonly endM?: SetMetres;
  /** In order along the row. */
  readonly lines?: readonly SteelLine[];
  /** Each purlin's place up the panels, metres from the low edge. */
  readonly purlins?: readonly { readonly id: PartId; readonly at: number }[];
  readonly sizes?: readonly (SteelOnLine & {
    readonly part: SteelPart;
    readonly size: SteelSize;
  })[];
  readonly feet?: readonly (SteelOnLine & { readonly foot: SteelFoot })[];
  readonly bolts?: readonly (SteelOnLine & {
    readonly joint: SteelJoint;
    readonly bolt: SteelBolt;
  })[];
  /** `along`: the bay that starts at this line; `across`: front to back on this line. */
  readonly braces?:
    | readonly { readonly at: PartId; readonly way: BraceWay; readonly on: boolean }[]
    | SteelBracesWord;
  /** Where a long bar joins, metres along the row. */
  readonly joins?: readonly { readonly purlin: PartId; readonly at: number }[];
  /** A beam from leg to leg over a thing. */
  readonly beams?: readonly {
    readonly from: PartId;
    readonly to: PartId;
    readonly end: LegEnd;
    readonly mid?: number;
    readonly size: SteelSize;
  }[];
  /** This row's own wind shield choice, when it differs from its frame's. */
  readonly shield?: boolean;
  /** The last id this row gave out: so one is never given twice. */
  readonly last?: PartId;
  /** Sag rods, in the bay that starts at this line. */
  readonly rods?: readonly PartId[];
  /** The row as it was when the hand changed it. */
  readonly was: { readonly across: number; readonly way: PanelRow['way']; readonly up: number };
}

/**
 * The word for a row's braces where no line says its own: the row's own *none* or *every*, else its
 * frame's *All rows* word; `null` leaves them to the maker's rule. The steel and the row's sheet both
 * read this one.
 */
export const bracesWordOf = (
  hand: Pick<SteelHand, 'braces'> | null | undefined,
  frame: Pick<SteelFrame, 'braces'>,
): SteelBracesWord | null =>
  typeof hand?.braces === 'string' ? hand.braces : (frame.braces ?? null);

/** A panel row that has steel. */
export interface SteelRow {
  /**
   * The panel row, by id. A row a hand changed stays when its panel row is gone, until the Structure
   * step names it and drops it (`steelTidied`).
   */
  readonly row: string;
  readonly frame: SteelFrameId;
  /**
   * `laidOf` the row when its steel was last in step with it: a row whose panels give another sum
   * changed while the steel was away, and the Structure step names it.
   */
  readonly laid: string;
  readonly hand?: SteelHand;
}

/** The steel of a design. A lightning rod stays in the panels' safety: this step shows and moves it. */
export interface StudioSteel {
  /** The maker's method (`STEEL_MAKER`). */
  readonly maker: number;
  readonly frames: readonly SteelFrame[];
  /** One for each panel row that has steel. */
  readonly rows: readonly SteelRow[];
  readonly floors: readonly SteelFloor[];
  readonly land?: SteelLand;
  /** How often people come to clean and check. */
  readonly use?: SteelUse;
  readonly walks: readonly SteelWalk[];
  /**
   * The first walkway offer was put off with *Not now* (`E26`): it is not asked again, and waits
   * under All steel at the rows that need a walkway. Absent: it was never put off.
   */
  readonly walkLater?: true;
  readonly pergolas?: readonly SteelPergola[];
}

/** FNV-1a, 64 bits, as two 32-bit halves: offset basis and prime (2^40 + 0x1b3). */
const FNV_HIGH = 0xcbf29ce4;
const FNV_LOW = 0x84222325;
const FNV_PRIME_LOW = 0x1b3;
const FNV_PRIME_SHIFT = 2 ** 8;
const WORD = 2 ** 32;
const BASE = 36;

/** The UTF-8 bytes of a text. */
function utf8Of(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000)
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
  }
  return bytes;
}

/** A 64-bit FNV-1a hash of a text's UTF-8 bytes, in base 36. */
function fnv1a64(text: string): string {
  let high = FNV_HIGH;
  let low = FNV_LOW;
  for (const byte of utf8Of(text)) {
    low = (low ^ byte) >>> 0;
    // Times the prime: the low half by 0x1b3, carried up, and the low half shifted 40 bits up.
    const lowTimes = low * FNV_PRIME_LOW;
    const carry = Math.floor(lowTimes / WORD);
    high = (high * FNV_PRIME_LOW + carry + ((low * FNV_PRIME_SHIFT) >>> 0)) >>> 0;
    low = lowTimes >>> 0;
  }
  let digits = '';
  while (high > 0 || low > 0) {
    const rest = high % BASE;
    high = Math.floor(high / BASE);
    const part = rest * WORD + low;
    low = Math.floor(part / BASE);
    digits = (part % BASE).toString(BASE) + digits;
  }
  return digits;
}

const HALF_DEGREES = 2;
const CM = 100;
const MM = 1_000;

/**
 * A short sum of a row's panels and where they stand (`T-M05-005`): the steel of a row whose panels
 * no longer give the same sum changed while a person was away, a row moved whole too, since its steel
 * went with it. The text `v2|<across>x<up>|<way>|<form>|<hold>|<tilt to 0.5°>|<low edge in
 * cm>|<gap in mm>|<long side>x<short side in mm>|<filled cells>|<middle east>x<north in
 * cm>|<direction in hundredths of a degree>`, hashed with 64-bit FNV-1a over UTF-8, in base 36, padded
 * with 0 to 12 characters and cut to its last 12. The place is read as the save keeps it, so a row
 * reads the same sum before and after its save. A saved `laid` is compared with it on every device,
 * so how it is made changes only with its `v`: a sum of `v1` (no place) reads as changed once, and
 * the note's answer writes the new one.
 */
export function laidOf(
  row: Pick<
    PanelRow,
    'across' | 'up' | 'way' | 'form' | 'hold' | 'tilt' | 'low' | 'gap' | 'out' | 'at' | 'turnDeg'
  >,
  panel: Pick<PanelFacts, 'lengthMm' | 'widthMm'> | undefined,
): string {
  const length = panel?.lengthMm ?? null;
  const width = panel?.widthMm ?? null;
  const [long, short] =
    length !== null && width !== null
      ? [Math.max(length, width), Math.min(length, width)]
      : [length, width];
  const mm = (side: number | null) => (side === null ? '' : String(Math.round(side)));
  const at = savedPoint(row.at);
  const text = [
    'v2',
    `${row.across}x${row.up}`,
    row.way,
    row.form,
    row.hold,
    String(Math.round(row.tilt.degrees * HALF_DEGREES) / HALF_DEGREES),
    String(Math.round(row.low.metres * CM)),
    String(Math.round(row.gap.metres * MM)),
    `${mm(long)}x${mm(short)}`,
    filledCells(row).join(','),
    `${Math.round(at.east * CM)}x${Math.round(at.north * CM)}`,
    String(Math.round(savedTurnDeg(row.turnDeg) * CM)),
  ].join('|');
  return fnv1a64(text).padStart(STEEL_LAID_LENGTH, '0').slice(-STEEL_LAID_LENGTH);
}
