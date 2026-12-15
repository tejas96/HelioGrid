import type { LegEnd, PartId, SteelBolt, SteelSize } from './steel';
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
import { floorAt, inRing, toRing } from './steel-maker-input';
import { footPlace, ownLegs, type RunLine, slideOf } from './steel-maker-lines';
import { type FrameRun, placeOf } from './steel-maker-run';

/**
 * One leg line of a tilted frame (`T-M05-005`): its rafter, joined where it is longer than a bar; its
 * legs, each from the floor under its own foot up to the rafter, as many along the rafter as keep its
 * spans; each foot's plate, block, anchors, and the bolts of leg to rafter.
 */

/** A column stub this near a foot is offered as the foot, with a cap. */
const STUB_NEAR_M = 0.3;
/** Two bolts of one joint stand this far apart; a bolt through a tube is this much longer than the tube. */
const BOLTS_APART_M = 0.03;
const THROUGH_MM = 30;
const ROUND_MM = 10;
const MM = 1_000;
const TUBES: readonly string[] = ['square', 'box', 'pipe'];
/** Feet that stand on a block, its height lifting the plate. */
const ON_BLOCK: readonly string[] = ['block', 'tied', 'raised'];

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
  more: SpotMore,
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
  const foot = footFor(frame, hand, own);
  const lift = ON_BLOCK.includes(foot.kind) ? foot.sizeMm[2] / MM : 0;
  const plate = foot.plateMm[0] / MM;
  const base = raised3(floor, lift + foot.plateMm[2] / MM);
  const size = sizeFor(frame, hand, 'leg', own) ?? run.sizes.leg;
  const top = raised3(head, sizeH(run.sizes.rafter) / 2);
  const end = legEndCode(place.end, place.mid);
  const bar = pieces.bar('leg', size, base, top, run.table.a, index, end);
  const more = { key: pieces.footKey(foot), line: index, end };
  pieces.spot('plate', raised3(floor, lift), UP, flat3(run.table.a), { ...more, long: plate });
  if (lift > 0)
    pieces.spot('block', floor, UP, flat3(run.table.a), { ...more, long: foot.sizeMm[0] / MM });
  const anchor = boltFor(frame, hand, 'anchor', own);
  const anchorKey = pieces.boltKey(anchor);
  anchors(pieces, run, raised3(floor, lift), plate, anchor.n, {
    ...more,
    key: anchorKey,
    bolt: anchorKey,
  });
  const bolt = legBolt(boltFor(frame, hand, 'leg_rafter', own), size);
  const boltKey = pieces.boltKey(bolt);
  const boltAt = plus3(head, times3(run.table.a, -sizeB(size) / 2));
  for (let i = 0; i < bolt.n; i++) {
    const z = (i - (bolt.n - 1) / 2) * BOLTS_APART_M;
    pieces.spot('bolt', raised3(boltAt, z), run.table.a, run.table.u, {
      key: boltKey,
      bolt: boltKey,
      line: index,
      end,
    });
  }
  const stub = stubNear(run, floor);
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
