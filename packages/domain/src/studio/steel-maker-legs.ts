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
import { legCleatOf } from './steel-maker-cleat';
import { boltFor, footFor, sizeFor } from './steel-maker-hand';
import { floorAt, inRing, type SteelRoofSite, toRing } from './steel-maker-input';
import { footPlace, ownLegs, type RunLine, slideOf } from './steel-maker-lines';
import { type FrameRun, placeOf } from './steel-maker-run';

/**
 * One leg line of a tilted frame (`T-M05-005`): its rafter, joined where it is longer than a bar; its
 * legs, each from the floor under its own foot up under the rafter, as many along the rafter as keep
 * its spans; each foot's plate, block, anchors, and the cleat plate and bolts of leg to rafter
 * (`legCleatOf`).
 */

/** A column stub this near a foot becomes the foot: a cap is cast on it. */
const STUB_NEAR_M = 0.3;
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
  /** The floor under its foot, its own lower end and its top: its top stands under the rafter. */
  readonly floor: V3;
  readonly base: V3;
  readonly top: V3;
  /** The rafter's top over the leg: a frame's height is measured to it, as the plan's rules read it. */
  readonly frameTop: V3;
  /** The highest a brace's or a knee's hole may meet the leg: two and a half bolts under its cleat's. */
  readonly clear: number;
  readonly bar: number;
}

/** A line as it was made: where it stands, and its legs front to back. */
export interface LineMade {
  readonly x: number;
  readonly id: PartId | null;
  readonly index: number;
  readonly legs: readonly LegMade[];
}

/** A bolt of leg to rafter through a part: through a tube it is the tube's width and 30 mm long. */
function throughOf(bolt: SteelBolt, part: SteelSize): SteelBolt {
  if (!TUBES.includes(part.shape)) return bolt;
  const long = Math.ceil((part.b + THROUGH_MM) / ROUND_MM) * ROUND_MM;
  return long > bolt.long ? { ...bolt, long } : bolt;
}

/**
 * The marks a bolt of leg to rafter carries in `side`: through the leg and its cleat, or through the
 * cleat and the rafter. The holes read it, so each bolt makes a hole only in the part it goes through.
 */
export const BOLT_IN_LEG = 0;
export const BOLT_IN_RAFTER = 1;
/** A brace's hole keeps two and a half bolts under the cleat's lowest bolt in the leg (IS 800). */
const CLEAR_BOLTS = 2.5;

/**
 * A leg's top: the cleat plate, its `n` bolts through the leg under the rafter and its `n` through the
 * rafter's web on its middle line (`legCleatOf`); the leg's top under the rafter. `head` is the rafter's
 * middle line over the leg's middle.
 */
function legTop(
  pieces: SteelPieces,
  run: FrameRun,
  given: { readonly bolt: SteelBolt; readonly leg: SteelSize; readonly thickMm: number },
  head: V3,
  at: { readonly line: number; readonly end: number },
): { readonly top: V3; readonly clear: number } {
  const rafter = run.sizes.rafter;
  const { u } = run.table;
  const cleat = legCleatOf(
    given.bolt,
    run.ask.frame.slots.legMm,
    { rafterMm: rafter.h, legMm: given.leg.b, thickMm: given.thickMm },
    u[2],
  );
  // The bolts stand on the leg's face where the plate lies, between the leg and the rafter.
  const face = plus3(head, times3(run.table.a, -sizeB(given.leg) / 2));
  const ground = flat3(u);
  const inLeg = pieces.boltKey(throughOf(given.bolt, given.leg));
  const inRafter = pieces.boltKey(throughOf(given.bolt, rafter));
  for (const drop of cleat.legDrops)
    pieces.spot('bolt', raised3(face, -drop), run.table.a, u, { ...at, bolt: inLeg });
  for (const along of cleat.rafterAlong)
    pieces.spot('bolt', plus3(face, times3(u, along)), run.table.a, u, {
      ...at,
      bolt: inRafter,
      side: BOLT_IN_RAFTER,
    });
  const middle = raised3(plus3(face, times3(ground, cleat.middle.along)), -cleat.middle.drop);
  pieces.spot('leg_cleat', middle, run.table.a, UP, {
    ...at,
    key: pieces.plateKey(cleat.mm),
    long: cleat.mm[1] / MM_PER_M,
  });
  const lowest = cleat.legDrops.at(-1) ?? cleat.topDrop;
  const clear = head[2] - lowest - (CLEAR_BOLTS * given.bolt.d) / MM_PER_M;
  return { top: raised3(head, -cleat.topDrop), clear };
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

/** A column stub near a foot: it becomes the foot, a cap cast on it. */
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
  const bolt = boltFor(frame, hand, 'leg_rafter', own);
  const end = legEndCode(place.end, place.mid);
  const at = { line: index, end };
  const thickMm = foot.plateMm[2];
  const { top, clear } = legTop(pieces, run, { bolt, leg: size, thickMm }, head, at);
  const bar = pieces.bar('leg', size, base, top, run.table.a, index, end);
  const frameTop = raised3(head, sizeH(run.sizes.rafter) / 2);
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
  if (stub !== null) notes.push({ kind: 'stub', line: index, end, thing: stub });
  return { end: place.end, mid: place.mid, s: place.s, floor, base, top, frameTop, clear, bar };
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
