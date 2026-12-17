import { MM_PER_M } from '../format/measurement';
import type { LegEnd, PartId, SteelBolt, SteelFoot, SteelSize } from './steel';
import { SOIL_START_MM, STUB_START_MM } from './steel-ask-starts';
import {
  flat3,
  legEndCode,
  placeOn,
  plus3,
  raised3,
  type SpotMore,
  type SteelNote,
  type SteelPieces,
  sizeB,
  sizeH,
  times3,
  UP,
  type V3,
} from './steel-maker';
import { barCuts, joinSpots } from './steel-maker-bars';
import { boltFor, footFor, sizeFor } from './steel-maker-hand';
import { floorAt, inRing, type SteelRoofSite, toRing } from './steel-maker-input';
import { footPlace, ownLegs, type RunLine, slideOf } from './steel-maker-lines';
import { type FrameRun, placeOf } from './steel-maker-run';

/**
 * One leg line of a tilted frame (`T-M05-005`): its rafter, joined where it is longer than a bar; its
 * legs, each from the floor under its own foot up to the rafter, as many along the rafter as keep its
 * spans; each foot's plate, block, anchors, and the bolts of leg to rafter.
 */

/** A column stub this near a foot is offered as the foot, with a cap. */
const STUB_NEAR_M = 0.3;
/**
 * The leg-to-rafter bolts stand in a line along the leg, each in its slot: between two of them the
 * slot's length and two and a half bolts (IS 800: 2.5 d between holes), and the leg's cut end one and a
 * half holes past the last slot's end (IS 800: a sawn end), the leg grown past the rafter where it must.
 */
const BOLTS_PITCH = 2.5;
export const HOLE_END_HOLES = 1.5;
/** A bolt through a tube is this much longer than the tube. */
const THROUGH_MM = 30;
const ROUND_MM = 10;
const TUBES: readonly string[] = ['square', 'box', 'pipe'];
/** Feet that stand on a block or a cap, its height lifting the plate. */
const ON_BLOCK: readonly string[] = ['block', 'tied', 'raised', 'cap'];

/** A leg as the braces and the feet read it. */
export interface LegMade {
  readonly end: LegEnd;
  readonly mid: number;
  readonly s: number;
  /** The floor under its foot, its own lower end, its top, and where it meets the rafter. */
  readonly floor: V3;
  readonly base: V3;
  readonly top: V3;
  readonly bar: number;
}

/** A line as it was made: where it stands, and its legs front to back. */
export interface LineMade {
  readonly x: number;
  readonly id: PartId | null;
  readonly index: number;
  readonly legs: readonly LegMade[];
}

/**
 * How far apart the leg-to-rafter bolts stand along the leg, and how far the leg reaches up past their
 * middle so the last slot keeps its end distance; metres.
 */
export function legPairOf(
  bolt: Pick<SteelBolt, 'd' | 'n'>,
  slot: readonly [number, number],
): { readonly apart: number; readonly reach: number } {
  const [wide, long] = slot;
  const apart = (long + BOLTS_PITCH * bolt.d) / MM_PER_M;
  const reach = (apart * (bolt.n - 1)) / 2 + ((long - wide) / 2 + HOLE_END_HOLES * wide) / MM_PER_M;
  return { apart, reach };
}

/** The bolt of leg to rafter: through a tube it is the tube's width and 30 mm long. */
function legBolt(bolt: SteelBolt, leg: SteelSize): SteelBolt {
  if (!TUBES.includes(leg.shape)) return bolt;
  const long = Math.ceil((leg.b + THROUGH_MM) / ROUND_MM) * ROUND_MM;
  return long > bolt.long ? { ...bolt, long } : bolt;
}

/** A rafter, in pieces of one bar where it is longer than one, joined a fifth of a span from a leg. */
function rafter(pieces: SteelPieces, run: FrameRun, line: RunLine, index: number) {
  if (run.sideways) return;
  const { frame, hand } = run.ask;
  const size = sizeFor(frame, hand, 'rafter', placeOf(line.id)) ?? run.sizes.rafter;
  const legs = run.legsAt.map(({ s }) => s);
  const cuts = barCuts(run.sR0, run.sR1, joinSpots(legs, []), run.barM, [], [], run.least);
  const at = (s: number) => placeOn(run.table, line.x, s, run.hRaf);
  const key = pieces.sizeKey(size);
  const bolt = pieces.boltKey(boltFor(frame, hand, 'bar_join', placeOf(line.id)));
  for (let i = 0; i + 1 < cuts.length; i++) {
    pieces.bar(
      'rafter',
      size,
      at(cuts[i] as number),
      at(cuts[i + 1] as number),
      run.table.n,
      index,
    );
    if (i > 0) {
      const place = at(cuts[i] as number);
      pieces.spot('splice', place, run.table.n, run.table.u, { line: index, key, bolt });
    }
  }
}

/** The anchors of a foot, evenly round its plate: four stand a sixth of the plate in from its edges. */
function anchors(
  pieces: SteelPieces,
  run: FrameRun,
  at: V3,
  plate: number,
  n: number,
  more: SpotMore<'anchor'>,
) {
  const along = flat3(run.table.a);
  const up = flat3(run.table.u);
  const reach = (plate / 3) * Math.SQRT2;
  for (let i = 0; i < n; i++) {
    const turn = Math.PI / 4 + (2 * Math.PI * i) / n;
    const off = plus3(times3(along, Math.cos(turn) * reach), times3(up, Math.sin(turn) * reach));
    pieces.spot('anchor', plus3(at, off), UP, along, more);
  }
}

/** What a person said of a roof's floor: its own, else its first side's. */
const roofFloorOf = (roof: SteelRoofSite | undefined) =>
  roof?.floors.find((one) => one.side === undefined) ?? roof?.floors[0];

/**
 * A raised block on a roof garden: it stands on the slab and rises through the soil — its depth as the
 * floor says, else the start — to stand its own height over it, the plate on top in the dry.
 */
export function raisedOver(roof: SteelRoofSite | undefined, foot: SteelFoot): SteelFoot {
  if (foot.kind !== 'raised') return foot;
  const soilMm = roofFloorOf(roof)?.soilMm?.value ?? SOIL_START_MM;
  const [long, wide] = foot.sizeMm;
  return { ...foot, sizeMm: [long, wide, soilMm + (foot.aboveSoilMm ?? 0)] };
}

/**
 * The cap cast on a column stub near a foot, which stands on it: the stub's sides as the floor says,
 * else the start (ours, confirm), as high as the pack's block, its J-bolts cast in it; the plate is the
 * leg's own.
 */
function capOn(run: FrameRun, foot: SteelFoot): SteelFoot {
  const floor = roofFloorOf(run.roof);
  const long = floor?.stubLongMm?.value ?? STUB_START_MM;
  const wide = floor?.stubWideMm?.value ?? STUB_START_MM;
  const { highMm, jBolt } = run.cap;
  return { kind: 'cap', sizeMm: [long, wide, highMm], anchorMm: jBolt.long, plateMm: foot.plateMm };
}

/** A column stub near a foot: offered as the foot, with a cap. */
function stubNear(run: FrameRun, at: V3): string | null {
  for (const stub of run.roof?.stubs ?? []) {
    if (
      inRing(stub.ring, at[0], at[1]) ||
      toRing(stub.ring, at[0], at[1]) <= run.half + STUB_NEAR_M
    ) {
      return stub.id;
    }
  }
  return null;
}

/** One leg and its foot. */
function leg(
  pieces: SteelPieces,
  run: FrameRun,
  line: RunLine,
  index: number,
  place: { readonly s: number; readonly end: LegEnd; readonly mid: number },
  notes: SteelNote[],
): LegMade {
  const { frame, hand } = run.ask;
  const own = placeOf(line.id, place.end, place.end === 'middle' ? place.mid : undefined);
  const head = footPlace(run, line.x, place.s);
  const floor: V3 = [head[0], head[1], floorAt(run.roof, run.table.deck, head[0], head[1])];
  const stub = stubNear(run, floor);
  const given = footFor(frame, hand, own);
  const foot = stub === null ? raisedOver(run.roof, given) : capOn(run, given);
  const lift = ON_BLOCK.includes(foot.kind) ? foot.sizeMm[2] / MM_PER_M : 0;
  const plate = foot.plateMm[0] / MM_PER_M;
  const base = raised3(floor, lift + foot.plateMm[2] / MM_PER_M);
  const size = sizeFor(frame, hand, 'leg', own) ?? run.sizes.leg;
  const bolt = legBolt(boltFor(frame, hand, 'leg_rafter', own), size);
  const pair = legPairOf(bolt, frame.slots.legMm);
  const top = raised3(head, Math.max(sizeH(run.sizes.rafter) / 2, pair.reach));
  const end = legEndCode(place.end, place.mid);
  const bar = pieces.bar('leg', size, base, top, run.table.a, index, end);
  const at = { line: index, end };
  const footKey = pieces.footKey(foot);
  pieces.spot('plate', raised3(floor, lift), UP, flat3(run.table.a), {
    ...at,
    key: footKey,
    long: plate,
  });
  if (lift > 0)
    pieces.spot(foot.kind === 'cap' ? 'cap' : 'block', floor, UP, flat3(run.table.a), {
      ...at,
      key: footKey,
      long: foot.sizeMm[0] / MM_PER_M,
    });
  // A cap's J-bolts are a block's: the leg's own where its foot is a block, else the pack's.
  const castGiven = ON_BLOCK.includes(given.kind);
  const anchor =
    foot.kind === 'cap' && !castGiven ? run.cap.jBolt : boltFor(frame, hand, 'anchor', own);
  anchors(pieces, run, raised3(floor, lift), plate, anchor.n, {
    ...at,
    bolt: pieces.boltKey(anchor),
  });
  const boltKey = pieces.boltKey(bolt);
  const boltAt = plus3(head, times3(run.table.a, -sizeB(size) / 2));
  for (let i = 0; i < bolt.n; i++) {
    const z = (i - (bolt.n - 1) / 2) * pair.apart;
    pieces.spot('bolt', raised3(boltAt, z), run.table.a, run.table.u, { ...at, bolt: boltKey });
  }
  if (stub !== null) notes.push({ kind: 'stub', line: index, end, thing: stub });
  return { end: place.end, mid: place.mid, s: place.s, floor, base, top, bar };
}

/**
 * A line: its rafter and its legs. `bare` names the leg ends (`legEndCode`) a hand's beam carries
 * instead of a leg of their own. The second side of a tent stands on the first side's top legs.
 */
export function lineSteel(
  pieces: SteelPieces,
  run: FrameRun,
  line: RunLine,
  index: number,
  notes: SteelNote[],
  bare: ReadonlySet<number> = new Set(),
): LineMade {
  rafter(pieces, run, line, index);
  const legs = ownLegs(run)
    .filter(({ end, mid }) => !bare.has(legEndCode(end, mid)))
    .map((place) => {
      const s = place.s + slideOf(line, place.end, place.mid);
      return leg(pieces, run, line, index, { ...place, s }, notes);
    });
  return { x: line.x, id: line.id, index, legs };
}
