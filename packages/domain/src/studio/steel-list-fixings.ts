import { STEEL_FIXINGS, type SteelFixing, type SteelFixingSize } from '../format/steel-facts';
import type { RoofMaterial } from './roof-material';
import {
  barKindOf,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotKindOf,
} from './steel-maker';
import { askFor, type SteelMakerSite, type SteelRowAsk } from './steel-maker-input';

/**
 * The fixings of rails on a sloped roof (`T-M05-005`), each by its kind and size, and the seals the roof
 * table's rain column asks with them: a sealing washer (EPDM) under each screw or bolt through a sheet,
 * a shingle's flashing or a tile's crown; an EPDM pad under each roof foot and short rail on a
 * trapezoidal or corrugated sheet (a corrugated sheet's hanger feet take the washer, not a pad).
 * A tile laid back over its hook, a slab's hanger in resin and a seam clamp seal themselves.
 */

/** One fixing as it is bought: its kind, its size as the trade writes it, and how many. */
export interface SteelFixingLine {
  readonly kind: SteelFixing;
  readonly name: string;
  readonly n: number;
}

export interface SteelFixings {
  readonly lines: readonly SteelFixingLine[];
  /** Sealing washers (EPDM), one under each screw or bolt through the roof's cover. */
  readonly washers: number;
  /** EPDM pads, one under each roof foot and each short rail on a metal sheet. */
  readonly pads: number;
}

/** The fixings that are bolts, written with their metric thread: the rest are screws. */
const BOLTS: ReadonlySet<SteelFixing> = new Set(['j_hook', 'coach_screw']);
/** Where a coach screw goes through the cover itself: a sheet over a wooden purlin, a shingle's flashing. */
const COACH_THROUGH: ReadonlySet<RoofMaterial> = new Set([
  'trapezoidal_sheet',
  'corrugated_gi',
  'asphalt_shingle',
]);
/** Where a hanger bolt goes through a sheet, a panel or a tile: each takes a sealing washer. */
const HANGER_THROUGH: ReadonlySet<RoofMaterial> = new Set([
  'corrugated_gi',
  'puf_panel',
  'fibre_cement',
  'tiles_on_rcc',
  // Through the crown of a country tile, into a solid board: drilled and sealed (plan §8).
  'country_tile',
]);
/** The metal sheets whose feet and short rails stand on an EPDM pad. */
const PADDED: ReadonlySet<RoofMaterial> = new Set(['trapezoidal_sheet', 'corrugated_gi']);

/** A fixing's size as the trade writes it: `M8 × 150` for a bolt, `5.5 × 75` for a screw. */
export const steelFixingName = (kind: SteelFixing, size: SteelFixingSize): string =>
  `${BOLTS.has(kind) ? 'M' : ''}${size.dMm} × ${size.longMm}`;

/** Every fixing is a small part the maker lays: a fixing the maker cannot code fails here. */
const FIXINGS_LAID: readonly SteelSpotKind[] = STEEL_FIXINGS satisfies readonly SteelSpotKind[];
const isFixing = (kind: SteelSpotKind): kind is SteelFixing => FIXINGS_LAID.includes(kind);

/** Whether a fixing or a hanger on a roof of this material goes through its cover and takes a washer. */
function washed(kind: SteelSpotKind, material: RoofMaterial): boolean {
  if (kind === 'screw' || kind === 'purlin_screw' || kind === 'j_hook') return true;
  if (kind === 'coach_screw') return COACH_THROUGH.has(material);
  return kind === 'hanger' && HANGER_THROUGH.has(material);
}

/** A running count of the fixings by kind, and of the seals under them. */
interface Counted {
  readonly fixings: Map<SteelFixing, number>;
  washers: number;
  pads: number;
}

/** One table's fixings and seals, on a roof of this material, added to the count. */
function rowCounted(made: SteelMade, row: SteelRowMade, material: RoofMaterial, out: Counted) {
  const padded = PADDED.has(material);
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const kind = spotKindOf(made.spots.kind[i] as number);
    if (kind === null) continue;
    if (isFixing(kind)) out.fixings.set(kind, (out.fixings.get(kind) ?? 0) + 1);
    if (washed(kind, material)) out.washers += 1;
    if (padded && kind === 'roof_foot') out.pads += 1;
  }
  if (!padded) return;
  for (let i = row.bars[0]; i < row.bars[1]; i++)
    if (barKindOf(made.bars.kind[i] as number) === 'short_rail') out.pads += 1;
}

/** Every fixing of the steel by its kind and size, and the seals under them. */
export function fixingsOf(
  made: SteelMade,
  asks: readonly SteelRowAsk[],
  site: Pick<SteelMakerSite, 'roofs' | 'fixings'>,
): SteelFixings {
  const out: Counted = { fixings: new Map(), washers: 0, pads: 0 };
  for (const row of made.rows) {
    const ask = askFor(asks, row);
    const material = ask === undefined ? undefined : site.roofs[ask.roof]?.material;
    if (material !== undefined) rowCounted(made, row, material, out);
  }
  const lines = STEEL_FIXINGS.flatMap((kind) => {
    const n = out.fixings.get(kind) ?? 0;
    return n > 0 ? [{ kind, name: steelFixingName(kind, site.fixings[kind]), n }] : [];
  });
  return { lines, washers: out.washers, pads: out.pads };
}
