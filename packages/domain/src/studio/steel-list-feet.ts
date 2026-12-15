import type { SteelBolt, SteelFoot, SteelJoint } from './steel';
import { type SteelMade, spotCodeOf } from './steel-maker';

/**
 * The feet of the parts list (`T-M05-005`, §7.2, §7.4): base plates, the J-bolts cast in a block and
 * the anchors in a slab, the bolts of leg to rafter, and the civil quantities the Result step's civil
 * group prices — concrete, bonding agent, grout under a bolted plate, shuttering, a tied block's bars.
 */

const MM = 1_000;
/** Grout under a bolted plate stands this thick (§14 row 27). */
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

/** A tally of things by a number, each with how many. */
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

/** A bolt by its joint, size, length and finish. */
export const boltKey = (bolt: SteelBolt, joint: string) =>
  `${joint}|${bolt.d}|${bolt.long}|${bolt.finish}`;
/** A foot's place as one number: its table, line and end. */
const placeKey = (made: SteelMade, i: number) =>
  ((made.spots.row[i] as number) * 65_536 + (made.spots.line[i] as number)) * 256 +
  (made.spots.end[i] as number);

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

const [PLATE, BLOCK, BOLT, ANCHOR] = (['plate', 'block', 'bolt', 'anchor'] as const).map(
  spotCodeOf,
);

/** Plates and blocks: each plate by its sides, the grout under a bolted one, a block's civil work. */
function platesOf(made: SteelMade, civil: Civil) {
  const plates = tally<{ mm: readonly [number, number, number] }>();
  const footAt = new Map<number, SteelFoot>();
  for (let i = 0; i < made.spots.count; i++) {
    const kind = made.spots.kind[i] as number;
    const key = made.spots.key[i] as number;
    const foot = made.feet[key];
    if (foot === undefined) continue;
    if (kind === BLOCK) blockCivil(civil, foot, made.spots.long[i] as number);
    if (kind !== PLATE) continue;
    footAt.set(placeKey(made, i), foot);
    plates.add(key, { mm: foot.plateMm });
    if (foot.kind === 'bolt')
      civil.groutL += (foot.plateMm[0] / MM) * (foot.plateMm[1] / MM) * GROUT_M * MM;
  }
  return { plates: plates.list(), footAt };
}

/** The bolts of leg to rafter, by the bolt each leg was given. */
function legBoltsOf(made: SteelMade, bolts: Tally<{ bolt: SteelBolt; joint: SteelJoint }>) {
  const counts = new Map<number, number>();
  for (let i = 0; i < made.spots.count; i++) {
    const key = made.spots.key[i] as number;
    if (made.spots.kind[i] === BOLT) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const [key, n] of counts) {
    const own = made.bolts[key];
    if (own !== undefined)
      bolts.add(boltKey(own, 'leg_rafter'), { bolt: own, joint: 'leg_rafter' }, n);
  }
}

/** The anchors of the feet: J-bolts cast in a block, or anchors set in the slab under a plate. */
function anchorsOf(made: SteelMade, footAt: ReadonlyMap<number, SteelFoot>) {
  const anchors = tally<{ bolt: SteelBolt; cast: boolean }>();
  for (let i = 0; i < made.spots.count; i++) {
    const key = made.spots.key[i] as number;
    const own = made.bolts[key];
    if (made.spots.kind[i] !== ANCHOR || own === undefined) continue;
    const foot = footAt.get(placeKey(made, i));
    const cast = foot !== undefined && CAST.includes(foot.kind);
    anchors.add(key * 2 + Number(cast), { bolt: own, cast });
  }
  return anchors.list();
}

/** The feet: plates, J-bolts and anchors, leg-to-rafter bolts, and the civil quantities. */
export function feetOf(made: SteelMade, bolts: Tally<{ bolt: SteelBolt; joint: SteelJoint }>) {
  const civil: Civil = {
    blocks: 0,
    concreteM3: 0,
    bondingM2: 0,
    groutL: 0,
    shutteringM2: 0,
    tieBars: null,
  };
  const { plates, footAt } = platesOf(made, civil);
  legBoltsOf(made, bolts);
  return { plates, anchors: anchorsOf(made, footAt), civil };
}
