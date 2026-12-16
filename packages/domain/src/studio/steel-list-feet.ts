import type { SteelBolt, SteelFoot } from './steel';
import {
  type BoltKey,
  boltAt,
  type FootKey,
  footAt,
  type SteelMade,
  spotBoltKey,
  spotCodeOf,
  spotFootKey,
} from './steel-maker';

/**
 * The feet of the parts list (`T-M05-005`): base plates, the J-bolts cast in a block and the anchors
 * in a slab, and the civil quantities the Result step's civil group prices — concrete, bonding agent,
 * grout under a bolted plate, shuttering, a tied block's bars.
 */

const MM = 1_000;
/** Grout under a bolted plate stands this thick: ours, confirm. */
const GROUT_M = 0.025;
/** A tied block's bar stays this far inside the block's top. */
const BAR_COVER_M = 0.05;
/** Feet cast on a block, their J-bolts in its concrete. */
const CAST: readonly string[] = ['block', 'tied', 'raised'];

export interface SteelCivil {
  readonly blocks: number;
  readonly concreteM3: number;
  readonly bondingM2: number;
  readonly groutL: number;
  readonly shutteringM2: number;
  readonly tieBars: { readonly n: number; readonly m: number; readonly dMm: number } | null;
}

type Civil = { -readonly [K in keyof SteelCivil]: SteelCivil[K] };

/** A tally of things by a key, each with how many. */
export interface Tally<Thing> {
  add(key: number | string, thing: Thing, n?: number): void;
  list(): (Thing & { readonly n: number })[];
}

/** A tally of things by a key — a number or a text — each with how many. */
export function tally<Thing>(): Tally<Thing> {
  const out = new Map<number | string, { thing: Thing; n: number }>();
  return {
    add(key: number | string, thing: Thing, n = 1) {
      const had = out.get(key);
      if (had === undefined) out.set(key, { thing, n });
      else had.n += n;
    },
    list: () => [...out.values()].map(({ thing, n }) => ({ ...thing, n })),
  };
}

/** A bolt as it is bought: by its joint, size, length and finish. */
export const boltKey = (bolt: SteelBolt, joint: string) =>
  `${joint}|${bolt.d}|${bolt.long}|${bolt.finish}`;
/** A foot's place: its table, line and end. */
const placeKey = (made: SteelMade, i: number) =>
  `${made.spots.row[i]}|${made.spots.line[i]}|${made.spots.end[i]}`;

/** One block's concrete, bonding, shuttering and tie bars, added to the job's. */
function blockCivil(civil: Civil, foot: SteelFoot, long: number) {
  const [wide, high] = [foot.sizeMm[1] / MM, foot.sizeMm[2] / MM];
  civil.blocks += 1;
  civil.concreteM3 += long * wide * high;
  civil.bondingM2 += long * wide;
  civil.shutteringM2 += 2 * (long + wide) * high;
  if (foot.kind !== 'tied' || foot.bars === undefined) return;
  const n = foot.bars.n * Math.max(1, Math.round(long / (foot.sizeMm[0] / MM)));
  const ties = civil.tieBars ?? { n: 0, m: 0, dMm: foot.bars.dMm };
  civil.tieBars = {
    n: ties.n + n,
    m: ties.m + n * (foot.bars.deepMm / MM + high - BAR_COVER_M),
    dMm: foot.bars.dMm,
  };
}

const [PLATE, BLOCK, ANCHOR] = (['plate', 'block', 'anchor'] as const).map(spotCodeOf);

/** Plates and blocks: each plate by its sides, the grout under a bolted one, a block's civil work. */
function platesOf(made: SteelMade, civil: Civil) {
  const byFoot = new Map<FootKey, number>();
  const placed = new Map<string, SteelFoot>();
  for (let i = 0; i < made.spots.count; i++) {
    const kind = made.spots.kind[i] as number;
    const key = spotFootKey(made.spots, i);
    const foot = footAt(made, key);
    if (key === null || foot === undefined) continue;
    if (kind === BLOCK) blockCivil(civil, foot, made.spots.long[i] as number);
    if (kind !== PLATE) continue;
    placed.set(placeKey(made, i), foot);
    byFoot.set(key, (byFoot.get(key) ?? 0) + 1);
  }
  // Two feet of one plate are one line: the plate is what is bought, and what holds it down.
  const plates = tally<{ mm: readonly [number, number, number]; cast: boolean }>();
  for (const [key, n] of byFoot) {
    const foot = footAt(made, key) as SteelFoot;
    const cast = CAST.includes(foot.kind);
    plates.add(`${foot.plateMm.join('x')}|${cast}`, { mm: foot.plateMm, cast }, n);
    if (foot.kind === 'bolt')
      civil.groutL += n * (foot.plateMm[0] / MM) * (foot.plateMm[1] / MM) * GROUT_M * MM;
  }
  return { plates: plates.list(), placed };
}

/** The anchors of the feet: J-bolts cast in a block, or anchors set in the slab under a plate. */
function anchorsOf(made: SteelMade, placed: ReadonlyMap<string, SteelFoot>) {
  const byBolt = new Map<number, number>();
  for (let i = 0; i < made.spots.count; i++) {
    const key = spotBoltKey(made.spots, i);
    if (made.spots.kind[i] !== ANCHOR || boltAt(made, key) === undefined) continue;
    const foot = placed.get(placeKey(made, i));
    const cast = Number(foot !== undefined && CAST.includes(foot.kind));
    byBolt.set(key * 2 + cast, (byBolt.get(key * 2 + cast) ?? 0) + 1);
  }
  // Two keys of one anchor are one line: the anchor is what is bought.
  const anchors = tally<{ bolt: SteelBolt; cast: boolean }>();
  for (const [key, n] of byBolt) {
    const bolt = boltAt(made, Math.floor(key / 2) as BoltKey) as SteelBolt;
    const cast = key % 2 === 1;
    anchors.add(`${boltKey(bolt, 'anchor')}|${cast}`, { bolt, cast }, n);
  }
  return anchors.list();
}

/** The feet: plates, J-bolts and anchors, and the civil quantities. */
export function feetOf(made: SteelMade) {
  const civil: Civil = {
    blocks: 0,
    concreteM3: 0,
    bondingM2: 0,
    groutL: 0,
    shutteringM2: 0,
    tieBars: null,
  };
  const { plates, placed } = platesOf(made, civil);
  return { plates, anchors: anchorsOf(made, placed), civil };
}
