import type { SteelBolt, SteelFrame, SteelJoint } from './steel';
import type { SteelCutPlan } from './steel-cuts';
import { boltKey, feetOf, type SteelCivil, type Tally, tally } from './steel-list-feet';
import {
  barKindOf,
  STEEL_BAR_KINDS,
  STEEL_SPOT_KINDS,
  type SteelBarKind,
  type SteelMade,
  type SteelRowMade,
  type SteelSpotKind,
  spotCodeOf,
  spotKindOf,
} from './steel-maker';
import { LIP_PLATE_MM } from './steel-maker-braces';
import type { SteelRowAsk } from './steel-maker-input';

export type { SteelCivil } from './steel-list-feet';

/**
 * What to buy for the steel (`T-M05-005`, §7.2 "What is counted", §7.4): every part by its section
 * and length, every bolt by its size and length, plates, J-bolts and anchors, cleats, joint plates,
 * clamps, the wind shield, cable clips, earth points, and the civil quantities the Result step's civil
 * group prices; the kilos of whole bars, what the yard sells. No money: the device computes none.
 */

const MM = 1_000;
/** Steel weighs this much a cubic metre: a plate's kilos from its sides. */
const STEEL_KG_M3 = 7_850;
/** A cleat is this much of its angle; a joint plate this much of the section it joins. */
export const CLEAT_M = 0.08;
export const JOIN_PLATE_M = 0.25;
/** A cable clip each metre of row (§14 row 71); two screws hold the shield at each line. */
const CLIP_EVERY_M = 1;
const SHIELD_SCREWS_A_LINE = 2;

const PLATE = spotCodeOf('plate');
const CLEAT = spotCodeOf('cleat');
const SPLICE = spotCodeOf('splice');
const LIP = spotCodeOf('lip_plate');
const plateKg = (mm: readonly number[]) =>
  (((mm[0] ?? 0) * (mm[1] ?? 0) * (mm[2] ?? 0)) / MM ** 3) * STEEL_KG_M3;

/** The kilos of a small part, by its kind and key; 0 for what has no steel of its own here. */
export function spotKg(made: SteelMade, i: number): number {
  const kind = made.spots.kind[i] as number;
  const key = made.spots.key[i] as number;
  if (kind === PLATE) return plateKg(made.feet[key]?.plateMm ?? []);
  if (kind === LIP) return plateKg(LIP_PLATE_MM);
  if (kind === CLEAT) return (made.sizes[key]?.kgM ?? 0) * CLEAT_M;
  if (kind === SPLICE) return (made.sizes[key]?.kgM ?? 0) * JOIN_PLATE_M;
  return 0;
}

/** A bar's kilos: its length at its section's weight a metre, from the table. */
export const barKg = (made: SteelMade, i: number): number =>
  (made.bars.long[i] as number) * (made.sizes[made.bars.size[i] as number]?.kgM ?? 0);

/** One section: metres, kilos, pieces, and the whole bars its cut plans buy with their kilos. */
export interface SteelListSection {
  readonly size: number;
  readonly m: number;
  readonly kg: number;
  readonly pieces: number;
  readonly bars: number;
  readonly buyKg: number;
}

export interface SteelList {
  /** Each part by its section, length in mm and kind. */
  readonly pieces: readonly {
    readonly size: number;
    readonly mm: number;
    readonly kind: SteelBarKind;
    readonly n: number;
  }[];
  readonly sections: readonly SteelListSection[];
  readonly bolts: readonly {
    readonly bolt: SteelBolt;
    readonly joint: SteelJoint;
    readonly n: number;
  }[];
  readonly plates: readonly {
    readonly mm: readonly [number, number, number];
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
  /** How many of each part there are, by kind. */
  readonly count: Readonly<Partial<Record<SteelBarKind | SteelSpotKind, number>>>;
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
  readonly kg: {
    readonly steel: number;
    readonly aluminium: number;
    readonly small: number;
    readonly wholeBars: number;
  };
}

/** The bolts each kind of part takes at its joint, from its row's frame. */
const JOINTS: readonly [SteelBarKind | SteelSpotKind, SteelJoint, (frame: SteelFrame) => number][] =
  [
    ['brace', 'brace', (f) => 2 * f.bolts.brace.n],
    ['cross', 'brace', (f) => 2 * f.bolts.brace.n],
    ['knee', 'brace', (f) => 2 * f.bolts.brace.n],
    ['cleat', 'rafter_purlin', (f) => f.bolts.rafter_purlin.n],
    ['mid', 'clamp', (f) => f.bolts.clamp.n],
    ['end', 'clamp', (f) => f.bolts.clamp.n],
    ['splice', 'bar_join', (f) => f.bolts.bar_join.n],
    ['panel_bolt', 'panel_bolt', () => 1],
  ];

/** How many of each kind one table holds. */
function rowCounts(made: SteelMade, row: SteelRowMade) {
  const counts = new Map<SteelBarKind | SteelSpotKind, number>();
  const add = (kind: SteelBarKind | SteelSpotKind | null) => {
    if (kind !== null) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  };
  for (let i = row.bars[0]; i < row.bars[1]; i++) add(barKindOf(made.bars.kind[i] as number));
  for (let i = row.spots[0]; i < row.spots[1]; i++) add(spotKindOf(made.spots.kind[i] as number));
  return (kind: SteelBarKind | SteelSpotKind) => counts.get(kind) ?? 0;
}

/** Every bar by its section and length, and each section's metres and kilos. */
function barsOf(made: SteelMade) {
  const pieces = tally<{ size: number; mm: number; kind: SteelBarKind }>();
  const sections = new Map<number, { m: number; kg: number; pieces: number }>();
  let shieldM = 0;
  let rodM = 0;
  for (let i = 0; i < made.bars.count; i++) {
    const kind = barKindOf(made.bars.kind[i] as number);
    const size = made.bars.size[i] as number;
    const long = made.bars.long[i] as number;
    if (kind === 'shield') shieldM += long;
    if (kind === 'rod') rodM += long;
    if (kind === null || made.sizes[size] === undefined) continue;
    const mm = Math.round(long * MM);
    pieces.add((size * 100_000 + mm) * 32 + (made.bars.kind[i] as number), { size, mm, kind });
    const had = sections.get(size);
    if (had === undefined) sections.set(size, { m: mm / MM, kg: barKg(made, i), pieces: 1 });
    else [had.m, had.kg, had.pieces] = [had.m + mm / MM, had.kg + barKg(made, i), had.pieces + 1];
  }
  return { pieces: pieces.list(), sections, shieldM, rodM };
}

/** The bolts one table's joints take, from its frame. */
function jointBolts(
  frame: SteelFrame,
  has: (kind: SteelBarKind | SteelSpotKind) => number,
  bolts: Tally<{ bolt: SteelBolt; joint: SteelJoint }>,
) {
  for (const [kind, joint, per] of JOINTS) {
    const bolt = frame.bolts[joint];
    if (has(kind) > 0) bolts.add(boltKey(bolt, joint), { bolt, joint }, has(kind) * per(frame));
  }
}

/** Each table's parts by kind, and the bolts its joints take from its frame. */
function rowsCounted(
  made: SteelMade,
  frames: readonly SteelFrame[],
  bolts: Tally<{ bolt: SteelBolt; joint: SteelJoint }>,
) {
  const count: Partial<Record<SteelBarKind | SteelSpotKind, number>> = {};
  let shieldLines = 0;
  for (const row of made.rows) {
    const has = rowCounts(made, row);
    for (const kind of [...STEEL_BAR_KINDS, ...STEEL_SPOT_KINDS]) {
      if (has(kind) > 0) count[kind] = (count[kind] ?? 0) + has(kind);
    }
    if (has('shield') > 0) shieldLines += row.lines.length;
    const frame = frames.find((one) => one.id === row.frame);
    if (frame !== undefined) jointBolts(frame, has, bolts);
  }
  return { count, shieldLines };
}

/** The whole bars each section's cut plans buy, and their kilos. */
function buyOf(made: SteelMade, cuts: readonly SteelCutPlan[]) {
  const buy = new Map<number, { bars: number; kg: number }>();
  for (const plan of cuts) {
    const had = buy.get(plan.size) ?? { bars: 0, kg: 0 };
    buy.set(plan.size, {
      bars: had.bars + plan.bars,
      kg: had.kg + plan.buyM * (made.sizes[plan.size]?.kgM ?? 0),
    });
  }
  return buy;
}

/** The steel's list. `cuts` are the cut plans of the same steel (`steelCutsOf`). */
export function steelListOf(
  made: SteelMade,
  frames: readonly SteelFrame[],
  cuts: readonly SteelCutPlan[],
  asks: readonly SteelRowAsk[],
): SteelList {
  const bolts = tally<{ bolt: SteelBolt; joint: SteelJoint }>();
  const { count, shieldLines } = rowsCounted(made, frames, bolts);
  const bars = barsOf(made);
  const feet = feetOf(made, bolts);
  const buy = buyOf(made, cuts);
  const sections = [...bars.sections].map(([size, one]) => ({
    size,
    ...one,
    bars: buy.get(size)?.bars ?? 0,
    buyKg: buy.get(size)?.kg ?? 0,
  }));
  const of = (mat: string) => sections.filter((one) => made.sizes[one.size]?.mat === mat);
  let small = 0;
  for (let i = 0; i < made.spots.count; i++) small += spotKg(made, i);
  const clips = asks.reduce((sum, ask) => {
    const band = ask.sides[0]?.bands[0];
    return (
      sum +
      (band === undefined
        ? 0
        : Math.ceil((band.across * (band.size.alongM + band.gapM) - band.gapM) / CLIP_EVERY_M))
    );
  }, 0);
  return {
    pieces: bars.pieces,
    sections,
    bolts: bolts.list(),
    ...feet,
    castPlates: feet.anchors.some((one) => one.cast) ? 1 : 0,
    count,
    shield: { m: bars.shieldM, screws: shieldLines * SHIELD_SCREWS_A_LINE },
    rodM: bars.rodM,
    clips,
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
