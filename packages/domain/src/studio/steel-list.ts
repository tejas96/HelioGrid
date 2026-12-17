import { MM_PER_M } from '../format/measurement';
import type { SteelBolt, SteelFrame, SteelJoint } from './steel';
import { cutMmOf, type SteelCutPlan } from './steel-cuts';
import { jointBolts } from './steel-list-bolts';
import { feetOf, type SteelCivil, type Tally, tally } from './steel-list-feet';
import { fixingsOf, type SteelFixings } from './steel-list-fixings';
import {
  barKindOf,
  barSizeKey,
  footAt,
  plateAt,
  type SizeKey,
  SPOT_LENGTHS,
  SPOT_MARKS,
  STEEL_SPOT_KINDS,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  sizeAt,
  spotCodeOf,
  spotFootKey,
  spotKindOf,
  spotPlateKey,
  spotSizeKey,
} from './steel-maker';
import { LIP_PLATE_MM } from './steel-maker-braces';
import { askFor, bandWideOf, type SteelMakerSite, type SteelRowAsk } from './steel-maker-input';
import { CLEAT_M, JOIN_PLATE_M } from './steel-maker-joins';
import { makerPartsOf, type SteelKit, steelKitsOf } from './steel-maker-kits';
import { STEEL_BAR_KINDS, type SteelBarKind } from './steel-parts';

export type { SteelCivil } from './steel-list-feet';

/**
 * What to buy for the steel (`T-M05-005`): every part by its section and length, every bolt by its
 * size and length, plates, J-bolts and anchors, cleats and the legs' cleat plates, joint plates, clamps, the wind shield, cable
 * clips, earth points, and the civil quantities the Result step's civil group prices; the kilos of
 * whole bars, what the yard sells. No money: the device computes none.
 */

/** Steel weighs this much a cubic metre: a plate's kilos from its sides. */
const STEEL_KG_M3 = 7_850;
/** A cable clip each metre of a band of panels; two screws hold the shield at each line: ours, confirm. */
const CLIP_EVERY_M = 1;
const SHIELD_SCREWS_A_LINE = 2;

const PLATE = spotCodeOf('plate');
const CLEAT = spotCodeOf('cleat');
const SPLICE = spotCodeOf('splice');
const LIP = spotCodeOf('lip_plate');
const LEG_CLEAT = spotCodeOf('leg_cleat');
const plateKg = (mm: readonly number[]) =>
  (((mm[0] ?? 0) * (mm[1] ?? 0) * (mm[2] ?? 0)) / MM_PER_M ** 3) * STEEL_KG_M3;

/** The kilos of a small part, by its kind and key; 0 for what has no steel of its own here. */
export function spotKg(made: SteelMade, i: number): number {
  const kind = made.spots.kind[i] as number;
  if (kind === PLATE) return plateKg(footAt(made, spotFootKey(made.spots, i))?.plateMm ?? []);
  if (kind === LIP) return plateKg(LIP_PLATE_MM);
  if (kind === LEG_CLEAT) return plateKg(plateAt(made, spotPlateKey(made.spots, i)) ?? []);
  const kgM = sizeAt(made, spotSizeKey(made.spots, i))?.kgM ?? 0;
  if (kind === CLEAT) return kgM * CLEAT_M;
  if (kind === SPLICE) return kgM * JOIN_PLATE_M;
  return 0;
}

/** A bar's kilos: its length at its section's weight a metre, from the table. */
export const barKg = (made: SteelMade, i: number): number =>
  (made.bars.long[i] as number) * (sizeAt(made, barSizeKey(made.bars, i))?.kgM ?? 0);

/** One section: metres, kilos, pieces, and the whole bars its cut plans buy with their kilos. */
export interface SteelListSection {
  readonly size: SizeKey;
  readonly m: number;
  readonly kg: number;
  readonly pieces: number;
  readonly bars: number;
  /** The whole bars' kilos, and the pieces longer than a bar at their own length. */
  readonly buyKg: number;
}

export interface SteelList {
  /** Each part by its section, cut length in mm and kind. */
  readonly pieces: readonly {
    readonly size: SizeKey;
    readonly mm: number;
    readonly kind: SteelBarKind;
    readonly n: number;
  }[];
  readonly sections: readonly SteelListSection[];
  /** Pieces longer than a stock bar gives: each bought on its own, at its length (the checker names them). */
  readonly over: readonly { readonly size: SizeKey; readonly mm: number; readonly n: number }[];
  readonly bolts: readonly {
    readonly bolt: SteelBolt;
    readonly joint: SteelJoint;
    readonly n: number;
  }[];
  /** Base plates by their sides, and whether they sit on J-bolts cast in a block or on anchors in the slab. */
  readonly plates: readonly {
    readonly mm: readonly [number, number, number];
    readonly cast: boolean;
    readonly n: number;
  }[];
  /** J-bolts cast in a block, and anchors in the slab. */
  readonly anchors: readonly {
    readonly bolt: SteelBolt;
    readonly cast: boolean;
    readonly n: number;
  }[];
  /** One wooden plate with the plate's four holes casts every J-bolt of a job. */
  readonly castPlates: number;
  /** The fixings of rails on a sloped roof by kind and size, and the seals under them. */
  readonly fixings: SteelFixings;
  /**
   * How many of each part there are, by kind: a mark is not a part, and a part bought by the metre
   * (a gutter, a down-pipe, an in-roof kit's edge strip) is in `metres` instead.
   */
  readonly count: Readonly<Partial<Record<SteelBarKind | SteelSpotKind, number>>>;
  /** The parts bought by the metre, by kind. */
  readonly metres: Readonly<Partial<Record<SteelSpotKind, number>>>;
  /** Each maker's own parts, counted from its typed table once a roof (`steelKitsOf`). */
  readonly kits: readonly SteelKit[];
  readonly shield: { readonly m: number; readonly screws: number };
  readonly rodM: number;
  readonly clips: number;
  readonly civil: SteelCivil;
  /** Each weights frame's blocks as typed from a maker's table or the engineer; `null`: not typed yet. */
  readonly ballast: readonly {
    readonly frame: string;
    readonly kgEach: number | null;
    readonly count: number | null;
  }[];
  /**
   * Steel and aluminium as made; the small parts' steel; and what the yard sells: the whole steel bars
   * bought, the pieces longer than a bar at their own length, and the small parts.
   */
  readonly kg: {
    readonly steel: number;
    readonly aluminium: number;
    readonly small: number;
    readonly wholeBars: number;
  };
}

type Bolts = Tally<{ bolt: SteelBolt; joint: SteelJoint }>;
/** More than there are kinds of bar, and longer than any piece with a section, mm: a piece's key is one number. */
const KINDS = 64;
const PIECE_MM_MOST = 100_000;

/** Whether a kind of part is bought by the metre. */
const byMetre = (kind: SteelBarKind | SteelSpotKind): kind is SteelSpotKind =>
  (SPOT_LENGTHS as ReadonlySet<string>).has(kind);

/** How many of each kind one table holds, and the metres of the parts bought by the metre. */
function rowCounts(made: SteelMade, row: SteelRowMade) {
  const counts = new Map<SteelBarKind | SteelSpotKind, number>();
  const add = (kind: SteelBarKind | SteelSpotKind | null, n = 1) => {
    if (kind !== null) counts.set(kind, (counts.get(kind) ?? 0) + n);
  };
  for (let i = row.bars[0]; i < row.bars[1]; i++) add(barKindOf(made.bars.kind[i] as number));
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const kind = spotKindOf(made.spots.kind[i] as number);
    if (kind === null || SPOT_MARKS.has(kind)) continue;
    add(kind, byMetre(kind) ? (made.spots.long[i] as number) : 1);
  }
  return (kind: SteelBarKind | SteelSpotKind) => counts.get(kind) ?? 0;
}

/** Every bar by its section and cut length, and each section's metres and kilos. */
function barsOf(made: SteelMade) {
  const pieces = tally<{ size: SizeKey; mm: number; kind: SteelBarKind }>();
  const sections = new Map<SizeKey, { m: number; kg: number; pieces: number }>();
  let shieldM = 0;
  let rodM = 0;
  for (let i = 0; i < made.bars.count; i++) {
    const kind = barKindOf(made.bars.kind[i] as number);
    const size = barSizeKey(made.bars, i);
    const long = made.bars.long[i] as number;
    if (kind === 'shield') shieldM += long;
    if (kind === 'rod') rodM += long;
    if (kind === null || sizeAt(made, size) === undefined) continue;
    const mm = cutMmOf(made, i);
    pieces.add((size * PIECE_MM_MOST + mm) * KINDS + (made.bars.kind[i] as number), {
      size,
      mm,
      kind,
    });
    const had = sections.get(size);
    if (had === undefined) sections.set(size, { m: mm / MM_PER_M, kg: barKg(made, i), pieces: 1 });
    else
      [had.m, had.kg, had.pieces] = [
        had.m + mm / MM_PER_M,
        had.kg + barKg(made, i),
        had.pieces + 1,
      ];
  }
  return { pieces: pieces.list(), sections, shieldM, rodM };
}

/** Each table's parts by kind, and the bolts its joints take. */
function rowsCounted(
  made: SteelMade,
  frames: readonly SteelFrame[],
  asks: readonly SteelRowAsk[],
  bolts: Bolts,
) {
  const count: Partial<Record<SteelBarKind | SteelSpotKind, number>> = {};
  const metres: Partial<Record<SteelSpotKind, number>> = {};
  let shieldLines = 0;
  for (const row of made.rows) {
    const has = rowCounts(made, row);
    for (const kind of [...STEEL_BAR_KINDS, ...STEEL_SPOT_KINDS]) {
      if (has(kind) <= 0) continue;
      if (byMetre(kind)) metres[kind] = (metres[kind] ?? 0) + has(kind);
      else count[kind] = (count[kind] ?? 0) + has(kind);
    }
    if (has('shield') > 0) shieldLines += row.lines.length;
    const frame = frames.find((one) => one.id === row.frame);
    if (frame !== undefined) jointBolts(made, row, { frame, ask: askFor(asks, row) }, bolts);
  }
  return { count, metres, shieldLines };
}

/** The whole bars each section's cut plans buy, the pieces longer than a bar, and their kilos. */
function buyOf(made: SteelMade, cuts: readonly SteelCutPlan[]) {
  const buy = new Map<SizeKey, { bars: number; kg: number }>();
  const over = tally<{ size: SizeKey; mm: number }>();
  for (const plan of cuts) {
    const kgM = sizeAt(made, plan.size)?.kgM ?? 0;
    const overM = plan.over.reduce((sum, mm) => sum + mm / MM_PER_M, 0);
    for (const mm of plan.over) over.add(`${plan.size}|${mm}`, { size: plan.size, mm });
    const had = buy.get(plan.size) ?? { bars: 0, kg: 0 };
    buy.set(plan.size, { bars: had.bars + plan.bars, kg: had.kg + (plan.buyM + overM) * kgM });
  }
  return { buy, over: over.list() };
}

/**
 * A cable clip each metre of every band of every side of a table, on the rails. A maker's frame — a
 * rail-less bracket, a cable frame, an in-roof kit — carries no rail: its maker's table counts its clips.
 */
const clipsOf = (asks: readonly SteelRowAsk[]) =>
  asks
    .filter((ask) => makerPartsOf(ask.frame).length === 0)
    .flatMap((ask) => ask.sides.flatMap((side) => side.bands))
    .reduce((sum, band) => sum + Math.ceil(bandWideOf(band) / CLIP_EVERY_M - 1e-9), 0);

/** The steel's list. `cuts` are the cut plans of the same steel (`steelCutsOf`). */
export function steelListOf(
  made: SteelMade,
  frames: readonly SteelFrame[],
  cuts: readonly SteelCutPlan[],
  asks: readonly SteelRowAsk[],
  site: SteelMakerSite,
): SteelList {
  const bolts: Bolts = tally();
  const { count, metres, shieldLines } = rowsCounted(made, frames, asks, bolts);
  const bars = barsOf(made);
  const feet = feetOf(made);
  const { buy, over } = buyOf(made, cuts);
  const sections = [...bars.sections].map(([size, one]) => ({
    size,
    ...one,
    bars: buy.get(size)?.bars ?? 0,
    buyKg: buy.get(size)?.kg ?? 0,
  }));
  const of = (mat: string) => sections.filter((one) => sizeAt(made, one.size)?.mat === mat);
  let small = 0;
  for (let i = 0; i < made.spots.count; i++) small += spotKg(made, i);
  return {
    pieces: bars.pieces,
    sections,
    over,
    bolts: bolts.list(),
    ...feet,
    castPlates: feet.anchors.some((one) => one.cast) ? 1 : 0,
    fixings: fixingsOf(made, asks, site),
    count,
    metres,
    kits: steelKitsOf(asks, site),
    shield: { m: bars.shieldM, screws: shieldLines * SHIELD_SCREWS_A_LINE },
    rodM: bars.rodM,
    clips: clipsOf(asks),
    ballast: frames
      .filter(
        (frame) => frame.ready === 'weights' && made.rows.some((row) => row.frame === frame.id),
      )
      .map((frame) => ({
        frame: frame.id,
        kgEach: frame.ballast?.kgEach.value ?? null,
        count: frame.ballast?.count ?? null,
      })),
    kg: {
      steel: of('steel').reduce((q, one) => q + one.kg, 0) + small,
      aluminium: of('aluminium').reduce((q, one) => q + one.kg, 0),
      small,
      wholeBars: of('steel').reduce((q, one) => q + one.buyKg, 0) + small,
    },
  };
}
