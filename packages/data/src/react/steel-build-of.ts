import {
  ringBox,
  STEEL_BUILD_JOINTS,
  STEEL_BUILD_PARTS,
  STEEL_BUILD_STEPS,
  type SteelBarKind,
  type SteelBuildStep,
  type SteelPartName,
  steelBoltName,
} from '@heliogrid/domain';
import {
  barKindOf,
  pointOf,
  type SteelAnswer,
  type SteelList,
  type SteelSpotKind,
  spotKindOf,
  type V3,
} from '@heliogrid/domain/studio-kernel';
import type { FloatList, SteelPartsDrawn, WholeList } from './steel-drawn';
import { BAR_PART, SPOT_PART } from './steel-parts-of';
import type { SteelBuildView, SteelPartLine } from './steel-views-view';

/**
 * How the steel is built, as the 3D shows it (`T-M05-005`): each step of the order of work lights
 * its own parts over the steps done, counts them as Parts does — by the lines of Parts themselves,
 * so the two never differ — and says what it tightens with the torque of the pack's table. A step
 * with no part on this roof is left out.
 */

type Answered = Extract<SteelAnswer, { scope: 'all' }>;

/** The step each line of Parts goes up in. */
const PART_STEP = new Map<SteelPartName, SteelBuildStep>(
  STEEL_BUILD_STEPS.flatMap((step) => STEEL_BUILD_PARTS[step].map((part) => [part, step] as const)),
);

/** The bars Parts counts in metres apart, by the line they stand on there. */
const BAR_METRES: Partial<Record<SteelBarKind, SteelPartName>> = { rod: 'rod', shield: 'shield' };

/**
 * The small parts Parts counts from the list rather than one by one: a plate and the anchor or J-bolt
 * that holds it go up with the plates, a leg's bolt with the rafter it holds, a bolt through a panel
 * with the clamps. A clamp point with no rib is a mark, never built.
 */
const SPOT_LISTED: Partial<Record<SteelSpotKind, SteelBuildStep>> = {
  plate: 'plates',
  anchor: 'plates',
  bolt: 'rafters',
  panel_bolt: 'clamps',
};

const order = (step: SteelBuildStep | null) =>
  step === null ? Number.POSITIVE_INFINITY : STEEL_BUILD_STEPS.indexOf(step);
const barStep = (made: SteelPartsDrawn, i: number) => {
  const kind = barKindOf(made.bars.kind[i] as number);
  const part = kind === null ? null : (BAR_PART[kind] ?? BAR_METRES[kind] ?? null);
  return part === null ? null : (PART_STEP.get(part) ?? null);
};
const spotStep = (made: SteelPartsDrawn, i: number) => {
  const kind = spotKindOf(made.spots.kind[i] as number);
  if (kind === null) return null;
  const part = SPOT_PART[kind];
  return part === null ? (SPOT_LISTED[kind] ?? null) : (PART_STEP.get(part) ?? null);
};

/** The steps this steel has, in the order of work: the panels always last. */
export function buildStepsOf(made: SteelPartsDrawn): readonly SteelBuildStep[] {
  const has = new Set<SteelBuildStep>(['panels']);
  for (let i = 0; i < made.bars.count; i++) {
    const step = barStep(made, i);
    if (step !== null) has.add(step);
  }
  for (let i = 0; i < made.spots.count; i++) {
    const step = spotStep(made, i);
    if (step !== null) has.add(step);
  }
  return STEEL_BUILD_STEPS.filter((step) => has.has(step));
}

type Kept = (i: number) => boolean;

/** The places in a list a test keeps, in order, with each table's new range. */
function keptOf(count: number, ranges: readonly (readonly [number, number])[], kept: Kept) {
  const at: number[] = [];
  const rows = ranges.map(([from, to]): [number, number] => {
    const start = at.length;
    for (let i = from; i < to && i < count; i++) if (kept(i)) at.push(i);
    return [start, at.length];
  });
  return { at, rows };
}

/** A list cut to the places kept, `stride` numbers a place. */
function cut<List extends WholeList | FloatList>(
  list: List,
  at: readonly number[],
  stride = 1,
): List {
  const out = new (list.constructor as new (n: number) => List)(at.length * stride);
  at.forEach((from, to) => {
    for (let k = 0; k < stride; k++) out[to * stride + k] = list[from * stride + k] as number;
  });
  return out;
}

/** The parts a test keeps, as the 3D draws them. */
export function partsKept(made: SteelPartsDrawn, bar: Kept, spot: Kept): SteelPartsDrawn {
  const bars = keptOf(
    made.bars.count,
    made.rows.map((row) => row.bars),
    bar,
  );
  const spots = keptOf(
    made.spots.count,
    made.rows.map((row) => row.spots),
    spot,
  );
  const b = made.bars;
  const s = made.spots;
  return {
    sizes: made.sizes,
    feet: made.feet,
    bars: {
      count: bars.at.length,
      kind: cut(b.kind, bars.at),
      size: cut(b.size, bars.at),
      from: cut(b.from, bars.at, 3),
      to: cut(b.to, bars.at, 3),
      up: cut(b.up, bars.at, 3),
      row: cut(b.row, bars.at),
      line: cut(b.line, bars.at),
      end: cut(b.end, bars.at),
    },
    spots: {
      count: spots.at.length,
      kind: cut(s.kind, spots.at),
      key: cut(s.key, spots.at),
      at: cut(s.at, spots.at, 3),
      up: cut(s.up, spots.at, 3),
      along: cut(s.along, spots.at, 3),
      long: cut(s.long, spots.at),
      row: cut(s.row, spots.at),
      line: cut(s.line, spots.at),
      end: cut(s.end, spots.at),
    },
    rows: made.rows.map((_, k) => ({
      bars: bars.rows[k] ?? [0, 0],
      spots: spots.rows[k] ?? [0, 0],
    })),
  };
}

/** The whole of the first table with a part lit: its ground box and its parts' middle height. */
function nearOf(made: SteelPartsDrawn, lit: SteelPartsDrawn) {
  const k = lit.rows.findIndex(({ bars, spots }) => bars[1] > bars[0] || spots[1] > spots[0]);
  const row = made.rows[k];
  if (row === undefined) return null;
  const points: V3[] = [];
  for (let i = row.bars[0]; i < row.bars[1]; i++)
    points.push(pointOf(made.bars.from, i), pointOf(made.bars.to, i));
  for (let i = row.spots[0]; i < row.spots[1]; i++) points.push(pointOf(made.spots.at, i));
  if (points.length === 0) return null;
  const ups = points.map((p) => p[2]);
  return {
    box: ringBox(points.map(([east, north]) => ({ east, north }))),
    upM: (Math.min(...ups) + Math.max(...ups)) / 2,
  };
}

/** The steps done before this one, in zinc, this one's own parts lit, and the table to go close on. */
export function buildDrawnOf(made: SteelPartsDrawn, step: SteelBuildStep) {
  const now = order(step);
  const lit = partsKept(
    made,
    (i) => barStep(made, i) === step,
    (i) => spotStep(made, i) === step,
  );
  return {
    done: partsKept(
      made,
      (i) => order(barStep(made, i)) < now,
      (i) => order(spotStep(made, i)) < now,
    ),
    lit,
    near: nearOf(made, lit),
  };
}

/** The bolts of some joints, one line for each bolt as it is bought — as Parts adds them. */
function boltLines(bolts: SteelList['bolts']) {
  const by = new Map<string, number>();
  for (const one of bolts) {
    const bolt = steelBoltName(one.bolt);
    by.set(bolt, (by.get(bolt) ?? 0) + one.n);
  }
  return [...by].map(([bolt, n]) => ({ bolt, n }));
}

/** The plates on each kind of fixing, the more first. */
function fixingsOf(list: SteelList) {
  const cast = list.plates.reduce((sum, one) => sum + (one.cast ? one.n : 0), 0);
  const set = list.plates.reduce((sum, one) => sum + (one.cast ? 0 : one.n), 0);
  return [
    { cast: true, plates: cast },
    { cast: false, plates: set },
  ]
    .filter((one) => one.plates > 0)
    .sort((a, b) => b.plates - a.plates);
}

/** Each joint a step tightens; an anchor as it is set: a J-bolt's nut, or an anchor in the slab. */
function tightensOf(list: SteelList, step: SteelBuildStep): SteelBuildView['tightens'] {
  const seen = new Set<string>();
  return STEEL_BUILD_JOINTS[step].flatMap((joint) => {
    const held =
      joint === 'anchor'
        ? list.anchors.map((one) => ({
            joint: one.cast ? ('anchor' as const) : ('slab_anchor' as const),
            bolt: one.bolt,
          }))
        : list.bolts.filter((one) => one.joint === joint);
    return held
      .map((one) => ({ joint: one.joint, bolt: steelBoltName(one.bolt), nm: one.bolt.torqueNm }))
      .filter((one) => {
        const key = `${one.joint}|${one.bolt}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  });
}

/** One step of how it is built: its parts from the lines of Parts (`lines`), bolts and torques. */
export function steelBuildOf(
  answer: Answered,
  lines: readonly SteelPartLine[],
  steps: readonly SteelBuildStep[],
  at: number,
  facts: { readonly cureDays: number; readonly coat: boolean },
): SteelBuildView | null {
  const step = steps[at];
  if (step === undefined) return null;
  const { list } = answer;
  const joints = STEEL_BUILD_JOINTS[step];
  const blocks = step === 'blocks' ? list.civil.blocks : 0;
  return {
    step,
    at,
    of: steps.length,
    parts: STEEL_BUILD_PARTS[step].flatMap((part, k) =>
      lines.filter((line) => line.part === part).map((line) => ({ ...line, own: k === 0 })),
    ),
    panels: null,
    bolts: boltLines(list.bolts.filter((one) => joints.includes(one.joint))),
    fixings: step === 'plates' ? fixingsOf(list) : [],
    tightens: tightensOf(list, step),
    cureDays: blocks > 0 ? facts.cureDays : null,
    coatCuts: blocks > 0 && facts.coat ? blocks : null,
    playing: false,
  };
}
