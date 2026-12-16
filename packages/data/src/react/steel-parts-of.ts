import {
  STEEL_PART_GROUPS,
  STEEL_PART_NAMES,
  type SteelBarKind,
  type SteelPartName,
  steelBoltName,
  steelPartGroupOf,
  steelSectionName,
  WALK_PART_NAMES,
  WALK_PART_UNITS,
} from '@heliogrid/domain';
import {
  CLEAT_M,
  JOIN_PLATE_M,
  SPOT_LENGTHS,
  STEEL_SPOT_KINDS,
  type SteelAnswer,
  type SteelMade,
  type SteelSpotKind,
  spotKindOf,
} from '@heliogrid/domain/studio-kernel';
import type {
  SteelPartLine,
  SteelPartsGroup,
  SteelPartsView,
  SteelWalkParts,
} from './steel-views-view';
import type { WalkCounted } from './steel-walks-view';

/**
 * Parts as the Structure step shows them (`T-M05-005`): every count of the maker's parts list,
 * grouped, each part a line for each size it comes in. Pure; no money — the price is the server's.
 */

const MM = 1_000;
const BY = ' × ';

/** Which line each bar stands on; the sag rods and the wind shield are counted in metres apart. */
export const BAR_PART: Readonly<Record<SteelBarKind, SteelPartName | null>> = {
  leg: 'leg',
  rafter: 'rafter',
  purlin: 'purlin',
  long: 'long',
  rail: 'rail',
  brace: 'brace',
  cross: 'cross',
  knee: 'knee',
  beam: 'beam',
  base: 'base',
  rod: null,
  shield: null,
  roof_rail: 'roof_rail',
  short_rail: 'short_rail',
  under_rail: 'under_rail',
  cable: 'cable',
  post: 'post',
};

/**
 * Which line each small part stands on. Plates, anchors and bolts are counted by the list itself, and
 * a clamp point with no rib is a mark, not a part.
 */
export const SPOT_PART: Readonly<Record<SteelSpotKind, SteelPartName | null>> = {
  plate: null,
  block: 'block',
  anchor: null,
  bolt: null,
  cleat: 'cleat',
  splice: 'joint_plate',
  mid: 'mid_clamp',
  end: 'end_clamp',
  panel_bolt: null,
  mat: 'mat',
  earth: 'earth',
  cap: 'cap',
  hook: 'hook',
  bracket: 'bracket',
  seam_clamp: 'seam_clamp',
  screw: 'screw',
  roof_foot: 'roof_foot',
  flashing: 'flashing',
  tray: 'tray',
  lip_plate: 'lip_plate',
  hanger: 'hanger',
  line_anchor: 'line_anchor',
  no_rib: null,
  gutter: 'gutter',
  downpipe: 'downpipe',
  edge_flashing: 'edge_flashing',
};

const sizeMm = (mm: readonly number[]) => mm.join(BY);

/** Lines added by part and size, each with how many. */
function linesOf() {
  const out = new Map<string, SteelPartLine>();
  return {
    add(
      part: SteelPartName,
      size: string | null,
      n: number | null,
      unit: SteelPartLine['unit'] = null,
    ) {
      const key = `${part}|${size ?? ''}`;
      const had = out.get(key);
      const count = had === undefined || had.count === null || n === null ? n : had.count + n;
      out.set(key, { part, size, count, unit });
    },
    list: () => [...out.values()],
  };
}

/** A small part's size: a cleat's angle and length, a joint plate's section, a block's sides and concrete. */
function spotSize(
  made: SteelMade,
  i: number,
  kind: SteelSpotKind,
  concrete: string,
): string | null {
  const key = made.spots.key[i] as number;
  if (kind === 'cleat' || kind === 'splice') {
    const size = made.sizes[key];
    if (size === undefined) return null;
    const long = Math.round((kind === 'cleat' ? CLEAT_M : JOIN_PLATE_M) * MM);
    return `${steelSectionName(size)}, ${long} mm`;
  }
  if (kind === 'block' || kind === 'cap') {
    const foot = made.feet[key];
    return foot === undefined ? null : `${sizeMm(foot.sizeMm)}, ${concrete}`;
  }
  return null;
}

type Answered = Extract<SteelAnswer, { scope: 'all' }>;
type Lines = ReturnType<typeof linesOf>;

/** The bars by their section, and the small parts by their size. */
function madeLines({ made, list }: Answered, concrete: string, lines: Lines) {
  for (const piece of list.pieces) {
    const part = BAR_PART[piece.kind];
    const size = made.sizes[piece.size];
    if (part !== null) lines.add(part, size === undefined ? null : steelSectionName(size), piece.n);
  }
  for (let i = 0; i < made.spots.count; i++) {
    const kind = spotKindOf(made.spots.kind[i] as number);
    const part = kind === null || SPOT_LENGTHS.has(kind) ? null : SPOT_PART[kind];
    if (kind !== null && part !== null) lines.add(part, spotSize(made, i, kind, concrete), 1);
  }
}

/** The parts bought by the metre, and each maker's own parts as its typed table names them. */
function makerLines({ list }: Answered, lines: Lines) {
  for (const kind of STEEL_SPOT_KINDS) {
    const part = SPOT_PART[kind];
    const metres = list.metres[kind];
    if (part !== null && metres !== undefined) lines.add(part, null, metres, 'm');
  }
  for (const kit of list.kits) for (const one of kit.counts) lines.add('kit', one.name, one.n);
}

/** Plates, anchors, the casting plate, weights and bolts, as the list counts them. */
function listedLines({ list }: Answered, lines: Lines) {
  for (const plate of list.plates) lines.add('plate', sizeMm(plate.mm), plate.n);
  for (const one of list.anchors)
    lines.add(one.cast ? 'j_bolt' : 'anchor', steelBoltName(one.bolt), one.n);
  lines.add('cast_plate', null, list.castPlates);
  for (const one of list.ballast)
    lines.add('ballast', one.kgEach === null ? null : `${one.kgEach} kg`, one.count);
  for (const one of list.bolts) lines.add('bolt', steelBoltName(one.bolt), one.n);
}

/** The whole bars to buy by their section, and each piece longer than a bar at its own length. */
function buyLines({ made, list }: Answered, lines: Lines) {
  for (const section of list.sections) {
    const size = made.sizes[section.size];
    if (size !== undefined) lines.add('stock', steelSectionName(size), section.bars);
  }
  for (const one of list.over) {
    const size = made.sizes[one.size];
    if (size !== undefined) lines.add('over', `${steelSectionName(size)}, ${one.mm} mm`, one.n);
  }
}

/** The shield, clips and rods in metres and counts, and the civil quantities. */
function measuredLines({ list }: Answered, concrete: string, lines: Lines) {
  lines.add('shield', null, list.shield.m, 'm');
  lines.add('shield_screw', null, list.shield.screws);
  lines.add('clip', null, list.clips);
  lines.add('rod', null, list.rodM, 'm');
  const { civil } = list;
  lines.add('concrete', concrete, civil.concreteM3, 'm³');
  lines.add('bonding', null, civil.bondingM2, 'm²');
  lines.add('grout', null, civil.groutL, 'L');
  lines.add('shuttering', null, civil.shutteringM2, 'm²');
  const ties = civil.tieBars;
  // A bar's cut is said in mm, as every cut of the steel is, in either unit.
  if (ties !== null) lines.add('tie_bars', `Ø${ties.dMm}, ${Math.round(ties.m * MM)} mm`, ties.n);
}

/** Every part the maker made, by its line. */
function partLines(answer: Answered, concrete: string) {
  const lines = linesOf();
  madeLines(answer, concrete, lines);
  makerLines(answer, lines);
  listedLines(answer, lines);
  buyLines(answer, lines);
  measuredLines(answer, concrete, lines);
  return lines.list();
}

const order = (part: SteelPartName) => STEEL_PART_NAMES.indexOf(part);

/**
 * Every line of Parts, in its order: a part with none (no shield on this job, no tied block) has no
 * line; a count not known yet keeps one. How it is built counts its steps from these same lines.
 */
export function steelPartLinesOf(answer: Answered, concrete: string): readonly SteelPartLine[] {
  return partLines(answer, concrete)
    .filter((line) => line.count === null || line.count > 0)
    .sort((a, b) => order(a.part) - order(b.part) || (a.size ?? '').localeCompare(b.size ?? ''));
}

/** Parts of a steel the maker answered for every row; `price` is the hook's to add. */
export function steelPartsOf(
  answer: Answered,
  concrete: string,
): Omit<SteelPartsView, 'price' | 'walks'> {
  const { list, cuts } = answer;
  const lines = steelPartLinesOf(answer, concrete);
  const groups: SteelPartsGroup[] = STEEL_PART_GROUPS.flatMap((group) => {
    const own = lines.filter((line) => steelPartGroupOf(line.part) === group);
    return own.length === 0 ? [] : [{ group, lines: own }];
  });
  const usedM = cuts.reduce((sum, plan) => sum + plan.usedM, 0);
  const buyM = cuts.reduce((sum, plan) => sum + plan.buyM, 0);
  return {
    kg: list.kg.steel + list.kg.aluminium,
    bars: list.sections.reduce((sum, section) => sum + section.bars, 0),
    barM: cuts[0]?.stock.barM ?? 0,
    leftOver: buyM > 0 ? Math.max(0, 1 - usedM / buyM) : 0,
    buyKg: list.kg.wholeBars,
    groups,
  };
}

/** Each walkway's own parts as Parts lists them: only what it has, in the order a yard reads them. */
export function steelWalkPartsOf(walks: readonly WalkCounted[]): readonly SteelWalkParts[] {
  return walks.map(({ number, count }) => ({
    number,
    lines: WALK_PART_NAMES.filter((part) => count[part] > 0).map((part) => ({
      part,
      count: count[part],
      unit: WALK_PART_UNITS[part],
    })),
  }));
}
