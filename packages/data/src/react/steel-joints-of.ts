import {
  type BoltSize,
  boltDepthMm,
  boltLongsFor,
  CONCRETE_KG_M3,
  type FootKind,
  MM_PER_M,
  PART_SCOPES,
  STEEL_BOLT_COUNT,
  type SteelFloor,
  type SteelFoot,
  type SteelFrame,
  type SteelJoint,
  type SteelPick,
  type SteelStepEvent,
  type StructureFoot,
  steelAskStartsOf,
} from '@heliogrid/domain';
import {
  barCodeOf,
  FOOT_SPOT_KINDS,
  legEndCode,
  length3,
  minus3,
  NO_LINE,
  pointOf,
  ROOF_RAIL_BARS,
  type SteelMade,
  type SteelSpotKind,
  spotCodeOf,
  spotKindOf,
  type V3,
} from '@heliogrid/domain/studio-kernel';
import { CLAMP_NEAR_M } from './steel-joint-of';
import { steelRowAt } from './steel-number-of';
import { steelPartAt } from './steel-pick';
import { STEEL_FEET_CHOICES, type SteelFeetChoice } from './steel-rows-moves-view';
import { type RowsSource, scopeOf } from './steel-rows-of';
import type { SteelBoltLine, SteelFeetView, SteelJointView } from './steel-rows-view';

/**
 * What the sheets of a joint and of a leg's feet show (`T-M05-005`): each
 * read off the steel the maker made at the part picked, so they say what stands there now.
 */

/** The joint a small part's bolt fastens, by the part. */
const SPOT_JOINT: Partial<Record<SteelSpotKind, SteelJoint>> = {
  bolt: 'leg_rafter',
  leg_cleat: 'leg_rafter',
  cleat: 'rafter_purlin',
  mid: 'clamp',
  end: 'clamp',
  panel_bolt: 'panel_bolt',
  splice: 'bar_join',
  anchor: 'anchor',
};
/** The small parts whose sheet is the feet: what a leg stands on. */
const FOOT_SPOTS: ReadonlySet<SteelSpotKind> = new Set(FOOT_SPOT_KINDS);
/** A leg's top: its bolts, its cleat and the clamp near it make one joint. */
const LEG_TOP: ReadonlySet<SteelJoint> = new Set(['leg_rafter', 'rafter_purlin', 'clamp']);
const CLAMPS = new Set([spotCodeOf('mid'), spotCodeOf('end')]);
const PERCENT = 100;
/** A clamp's or a panel's own bolt comes small; the frame's in these. */
const SMALL_BOLTS: readonly BoltSize[] = [8, 10];
const FRAME_BOLTS: readonly BoltSize[] = [10, 12, 16];

/** Which sheet a picked small part opens: its joint's bolts, or its leg's feet; `null`: its own pill. */
export function spotSheetOf(pick: SteelPick): 'joint' | 'feet' | null {
  if (pick.part !== 'spot') return null;
  const kind = spotKindOf(pick.kind);
  if (kind === null) return null;
  if (FOOT_SPOTS.has(kind)) return 'feet';
  return SPOT_JOINT[kind] !== undefined && kind !== 'splice' ? 'joint' : null;
}

/** The joint a small part's bolt fastens; `undefined` for a part no joint's bolt holds. */
const jointOfSpot = (code: number): SteelJoint | undefined => {
  const kind = spotKindOf(code);
  return kind === null ? undefined : SPOT_JOINT[kind];
};

/** The clamp nearest a point within a joint's reach, by its place in the list; `null` with none. */
function clampNear(made: SteelMade, range: readonly [number, number], here: V3): number | null {
  let best: { readonly i: number; readonly far: number } | null = null;
  for (let i = range[0]; i < range[1]; i++) {
    if (!CLAMPS.has(made.spots.kind[i] as number)) continue;
    const far = length3(minus3(pointOf(made.spots.at, i), here));
    if (far < CLAMP_NEAR_M && (best === null || far < best.far)) best = { i, far };
  }
  return best?.i ?? null;
}

/**
 * The bolts at the joint of a picked part, each joint once, as the maker fastened them: a leg's top
 * names its bolts, its cleat and the clamp nearest it; any other part its own.
 */
function boltsAt(made: SteelMade, pick: SteelPick): SteelBoltLine[] {
  const at = steelPartAt(made, pick);
  const row = made.rows[pick.row];
  if (at === null || row === undefined) return [];
  const { spots } = made;
  const own = jointOfSpot(spots.kind[at] as number);
  const top = own !== undefined && LEG_TOP.has(own);
  const line = pick.line ?? NO_LINE;
  const end = legEndCode(pick.end, pick.mid);
  const found = new Map<SteelJoint, SteelBoltLine>();
  const add = (i: number, joint: SteelJoint) => {
    const bolt = made.bolts[spots.bolt[i] as number];
    if (bolt !== undefined && !found.has(joint)) found.set(joint, { joint, bolt });
  };
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    const joint = jointOfSpot(spots.kind[i] as number);
    const mine = spots.line[i] === line && spots.end[i] === end;
    if (joint !== undefined && (i === at || (top && mine && LEG_TOP.has(joint)))) add(i, joint);
  }
  const clamp = top ? clampNear(made, row.spots, pointOf(spots.at, at)) : null;
  if (clamp !== null) add(clamp, 'clamp');
  return [...found.values()];
}

/** What a bolt of a joint goes through: the frame's parts it holds together. */
function throughOf(frame: SteelFrame | undefined, joint: SteelJoint | null) {
  const parts = frame?.parts;
  if (joint === 'anchor') return [];
  if (joint === 'leg_rafter') return [parts?.leg ?? null, parts?.rafter ?? null];
  if (joint === 'rafter_purlin') return [parts?.rafter ?? null, parts?.purlin ?? null];
  return [parts?.purlin ?? null];
}

/** The bolts of a joint and the one open. */
export function jointOf(
  { document, made }: RowsSource,
  foot: StructureFoot | null,
): SteelJointView | null {
  if (foot?.kind !== 'joint' || made === null) return null;
  const bolts = boltsAt(made, foot.pick);
  if (bolts.length === 0) return null;
  const frame = steelRowAt(document, made, foot.pick.row)?.frame;
  const clamp = bolts.find((one) => one.joint === 'clamp');
  const line = bolts.find((one) => one.joint === foot.bolt);
  const small = foot.bolt === 'clamp' || foot.bolt === 'panel_bolt';
  const open =
    line === undefined
      ? null
      : {
          joint: line.joint,
          bolt: line.bolt,
          sizes: small ? SMALL_BOLTS : FRAME_BOLTS,
          longs: boltLongsFor(line.bolt.d, throughOf(frame, line.joint), line.bolt.long),
          most: STEEL_BOLT_COUNT.max,
        };
  return {
    bolts,
    clampNm: clamp?.bolt.torqueNm ?? null,
    open,
    scope: scopeOf(document, PART_SCOPES, foot.scope, (hand) =>
      (hand.bolts ?? []).some((one) => one.joint === (foot.bolt ?? one.joint)),
    ),
  };
}

const LEG = barCodeOf('leg');

/** The foot a picked part stands on: a foot's own, else the one under its leg; with its row. */
function footAt(made: SteelMade, pick: SteelPick): SteelFoot | null {
  const at = steelPartAt(made, pick);
  const row = made.rows[pick.row];
  if (at === null || row === undefined) return null;
  const { spots } = made;
  const own = (i: number) => FOOT_SPOTS.has(spotKindOf(spots.kind[i] as number) ?? 'bolt');
  if (pick.part === 'spot') return own(at) ? (made.feet[spots.key[at] as number] ?? null) : null;
  if (made.bars.kind[at] !== LEG) return null;
  for (let i = row.spots[0]; i < row.spots[1]; i++) {
    if (own(i) && spots.line[i] === made.bars.line[at] && spots.end[i] === made.bars.end[at])
      return made.feet[spots.key[i] as number] ?? null;
  }
  return null;
}

const blockKg = (mm: readonly number[]) =>
  Math.round(((mm[0] ?? 0) * (mm[1] ?? 0) * (mm[2] ?? 0) * CONCRETE_KG_M3) / MM_PER_M ** 3);

/** How many feet of a kind the steel stands on, and the blocks' (or caps') weight on the roof. */
function countOf(made: SteelMade, kind: FootKind) {
  const blocks = new Set([spotCodeOf('block'), spotCodeOf('cap')]);
  const plate = spotCodeOf('plate');
  let feet = 0;
  let kg = 0;
  for (let i = 0; i < made.spots.count; i++) {
    const code = made.spots.kind[i] as number;
    const foot = made.feet[made.spots.key[i] as number];
    if (foot === undefined || foot.kind !== kind || (!blocks.has(code) && code !== plate)) continue;
    if (code === plate && kind !== 'bolt') continue;
    feet += 1;
    const long = made.spots.long[i] as number;
    if (blocks.has(code))
      kg += blockKg([long > 0 ? long * MM_PER_M : foot.sizeMm[0], foot.sizeMm[1], foot.sizeMm[2]]);
  }
  return { feet, kg: kind === 'bolt' ? null : kg };
}

/** The column stub under a cap: its sides as the floor says them, and the start; `null`: no cap. */
const stubOf = (
  foot: SteelFoot,
  floor: SteelFloor | undefined,
  startMm: number,
): SteelFeetView['stub'] =>
  foot.kind === 'cap'
    ? { sides: [floor?.stubLongMm?.value ?? null, floor?.stubWideMm?.value ?? null], startMm }
    : null;

/** What a leg stands on, and on bolts the slab. */
export function feetOf(
  { document, made, facts }: RowsSource,
  foot: StructureFoot | null,
  start: Pick<SteelFeetView, 'tied' | 'storm'>,
): SteelFeetView | null {
  if (foot?.kind !== 'feet' || made === null || document === null) return null;
  const now = footAt(made, foot.pick);
  const at = steelRowAt(document, made, foot.pick.row);
  const roof = document.panels?.rows.find((row) => row.id === at?.own.row)?.on;
  if (now === null || roof === undefined) return null;
  const onSlab = (STEEL_FEET_CHOICES as readonly string[]).includes(now.kind);
  const floor = document.steel?.floors.find((one) => one.on === roof && one.side === undefined);
  const starts = steelAskStartsOf(facts, null);
  const startMm = starts.slabMm;
  const slabMm = floor?.slabMm?.value ?? null;
  const share = facts.foot.slabDepthShare;
  return {
    kind: now.kind,
    choices: onSlab ? STEEL_FEET_CHOICES : [],
    blocks: facts.foot.blocksMm.map((mm) => ({
      mm,
      kg: blockKg(mm),
      on: now.kind !== 'bolt' && mm.every((side, i) => side === now.sizeMm[i]),
    })),
    tiedBars: now.bars?.n ?? facts.foot.tiedBars.n,
    slab:
      now.kind === 'bolt'
        ? {
            mm: slabMm,
            startMm,
            has: floor?.slabHas ?? null,
            depthMm: boltDepthMm(now.anchorMm, slabMm ?? startMm, share),
            anchorMm: now.anchorMm,
            sharePct: Math.round(share * PERCENT),
          }
        : null,
    stub: stubOf(now, floor, starts.stubMm),
    aboveSoilMm: now.kind === 'raised' ? (now.aboveSoilMm ?? null) : null,
    roof,
    count: {
      ...countOf(made, now.kind),
      longerM: now.kind === 'bolt' ? (facts.foot.block.sizeMm[2] ?? 0) / MM_PER_M : 0,
    },
    ...start,
    scope: scopeOf(document, PART_SCOPES, foot.scope, (hand) => hand.feet !== undefined),
  };
}

/** The foot a choice makes, from the foot there now: a block of a size, tied, or bolts on a plate. */
export function footChosen(
  facts: RowsSource['facts'],
  now: SteelFoot,
  choice: SteelFeetChoice,
  blockMm?: readonly [number, number, number],
): SteelFoot {
  const sizeMm = blockMm ?? (now.kind === 'bolt' ? facts.foot.block.sizeMm : now.sizeMm);
  if (choice === 'bolt') {
    const { plateMm, anchor } = facts.foot.bolt;
    return { kind: 'bolt', sizeMm: plateMm, anchorMm: anchor.long, plateMm: now.plateMm };
  }
  const block = { kind: choice, sizeMm, anchorMm: facts.bolts.anchor.long, plateMm: now.plateMm };
  return choice === 'tied' ? { ...block, bars: now.bars ?? facts.foot.tiedBars } : block;
}

/** The foot standing under the part the feet sheet was opened on. */
export const footUnder = (made: SteelMade | null, foot: StructureFoot | null): SteelFoot | null =>
  made === null || foot?.kind !== 'feet' ? null : footAt(made, foot.pick);

/**
 * What a finger on a part opens: a small part of a joint its bolts, one under a leg its feet, a rail its
 * supports over its pill (`R14`), else its pill.
 */
export function steelPickEvent(pick: SteelPick): SteelStepEvent {
  if (pick.part === 'bar' && ROOF_RAIL_BARS.has(pick.kind))
    return { type: 'open_rails', pick, from: null };
  const sheet = spotSheetOf(pick);
  if (sheet === 'joint') return { type: 'open_joint', pick, fromPart: false };
  return sheet === 'feet'
    ? { type: 'open_feet', pick, fromPart: false }
    : { type: 'pick_part', pick };
}
