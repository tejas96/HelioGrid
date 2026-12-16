import {
  STEEL_BUILD_JOINTS,
  STEEL_BUILD_STEPS,
  type SteelBuildStep,
  steelBoltName,
  steelSectionName,
} from '@heliogrid/domain';
import {
  barKindOf,
  type SteelAnswer,
  type SteelBarKind,
  type SteelSpotKind,
  spotKindOf,
} from '@heliogrid/domain/studio-kernel';
import type { FloatList, SteelPartsDrawn, WholeList } from './steel-drawn';
import type { SteelBuildView } from './steel-views-view';

/**
 * How the steel is built, as the 3D shows it (`T-M05-005`, `P06`): each step of the order of work lights
 * its own parts over the steps done, and says what it tightens with the torque of the pack's table.
 * A step with no part on this roof is left out.
 */

/** The step each bar goes up in. */
const BAR_STEP: Readonly<Record<SteelBarKind, SteelBuildStep>> = {
  base: 'plates',
  leg: 'legs',
  post: 'legs',
  rafter: 'rafters',
  beam: 'rafters',
  purlin: 'purlins',
  long: 'purlins',
  rail: 'purlins',
  roof_rail: 'purlins',
  short_rail: 'purlins',
  under_rail: 'purlins',
  cable: 'purlins',
  brace: 'braces',
  cross: 'braces',
  knee: 'braces',
  rod: 'braces',
  shield: 'clamps',
};

/** The step each small part goes up in; a clamp point with no rib is a mark, never built. */
const SPOT_STEP: Readonly<Record<SteelSpotKind, SteelBuildStep | null>> = {
  block: 'blocks',
  cap: 'blocks',
  mat: 'blocks',
  // A J-bolt cast in its block and an anchor set in the slab both hold a plate: they show with it.
  anchor: 'plates',
  plate: 'plates',
  roof_foot: 'plates',
  hook: 'plates',
  bracket: 'plates',
  seam_clamp: 'plates',
  screw: 'plates',
  hanger: 'plates',
  line_anchor: 'plates',
  bolt: 'rafters',
  lip_plate: 'braces',
  cleat: 'purlins',
  splice: 'purlins',
  mid: 'clamps',
  end: 'clamps',
  panel_bolt: 'clamps',
  earth: 'clamps',
  flashing: 'plates',
  tray: 'clamps',
  gutter: 'clamps',
  downpipe: 'clamps',
  edge_flashing: 'clamps',
  no_rib: null,
};

const order = (step: SteelBuildStep | null) =>
  step === null ? Number.POSITIVE_INFINITY : STEEL_BUILD_STEPS.indexOf(step);
const barStep = (made: SteelPartsDrawn, i: number) => {
  const kind = barKindOf(made.bars.kind[i] as number);
  return kind === null ? null : BAR_STEP[kind];
};
const spotStep = (made: SteelPartsDrawn, i: number) => {
  const kind = spotKindOf(made.spots.kind[i] as number);
  return kind === null ? null : SPOT_STEP[kind];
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

/** The steps done before this one, in zinc, and this one's own parts, lit. */
export function buildDrawnOf(made: SteelPartsDrawn, step: SteelBuildStep) {
  const now = order(step);
  return {
    done: partsKept(
      made,
      (i) => order(barStep(made, i)) < now,
      (i) => order(spotStep(made, i)) < now,
    ),
    lit: partsKept(
      made,
      (i) => barStep(made, i) === step,
      (i) => spotStep(made, i) === step,
    ),
  };
}

/** The section most of a step's bars are cut from. */
function mostSize(made: SteelPartsDrawn, step: SteelBuildStep): string | null {
  const by = new Map<number, number>();
  for (let i = 0; i < made.bars.count; i++) {
    if (barStep(made, i) !== step) continue;
    const size = made.bars.size[i] as number;
    by.set(size, (by.get(size) ?? 0) + 1);
  }
  const [most] = [...by.entries()].sort((a, b) => b[1] - a[1]);
  const size = most === undefined ? undefined : made.sizes[most[0]];
  return size === undefined ? null : steelSectionName(size);
}

/** One step of how the steel is built, with its counts and what it tightens. */
export function steelBuildOf(
  answer: Extract<SteelAnswer, { scope: 'all' }>,
  steps: readonly SteelBuildStep[],
  at: number,
  facts: { readonly cureDays: number; readonly coat: boolean },
): SteelBuildView | null {
  const step = steps[at];
  if (step === undefined) return null;
  const { made, list } = answer;
  let count = 0;
  for (let i = 0; i < made.bars.count; i++) if (barStep(made, i) === step) count += 1;
  for (let i = 0; i < made.spots.count; i++) if (spotStep(made, i) === step) count += 1;
  const joints = STEEL_BUILD_JOINTS[step];
  const bolts = [
    ...list.bolts,
    ...list.anchors.filter((one) => one.cast).map((one) => ({ ...one, joint: 'anchor' as const })),
  ];
  const tightens = joints.flatMap((joint) =>
    bolts
      .filter((one) => one.joint === joint)
      .map((one) => ({
        joint,
        bolt: steelBoltName(one.bolt),
        n: one.n,
        nm: one.bolt.torqueNm,
      })),
  );
  const blocks = step === 'blocks' ? list.civil.blocks : 0;
  return {
    step,
    at,
    of: steps.length,
    count,
    size: mostSize(made, step),
    tightens,
    cureDays: blocks > 0 ? facts.cureDays : null,
    coatCuts: blocks > 0 && facts.coat ? blocks : null,
    playing: false,
  };
}
