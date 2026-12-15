import type { PanelMarketFacts } from '../format/panel-facts';
import type { Roof } from './document';
import type { GroundPoint } from './ground';
import type { KnownHold, RowDraft } from './panel-layout';
import { panelSizeOf, panelsInRows } from './panel-rows';
import type { PanelHold, PanelKind } from './panels';
import { roofMaterialNow } from './roof-levels';
import { isRoofMaterial, type RoofMaterial, type RoofMounting } from './roof-material';
import type { SteelFloor } from './steel-ground';

/**
 * How a roof holds its panels (`T-M05-004`): the ways its material allows, the first one the start.
 * Panels lie flat on every sloped roof, and on a flat roof of sheets or tiles, with no choice.
 */

const ON_SLAB: readonly KnownHold[] = ['blocks', 'bolted', 'walk_under'];
const FLAT_HOLDS: Readonly<Record<RoofMounting, readonly KnownHold[]>> = {
  // Blocks stick to the floor, so nobody drills.
  concrete: ON_SLAB,
  // A bolt makes a hole in a rain cover.
  cover: ['weights', 'walk_under'],
  // The plants need the floor.
  raised_frame: ['walk_under'],
  metal: ['flat_on'],
  tile: ['flat_on'],
  cement: ['flat_on'],
  none: [],
};

/**
 * What a roof holds its panels as: its own material, and a roof of `other` the material a person said
 * it is like (`SteelFloor.like`, on the roof's own floor, else on one of its sides'), once said. The
 * Panels step and the Structure step both read this one, so a hold one offers the other allows.
 */
export function roofMaterialLike(
  roof: Roof,
  floors: readonly Pick<SteelFloor, 'on' | 'side' | 'like'>[] | undefined,
): RoofMaterial {
  const own = roofMaterialNow(roof);
  if (own !== 'other') return own;
  const mine = (floors ?? []).filter((floor) => floor.on === roof.id);
  const like = (mine.find((floor) => floor.side === undefined) ?? mine[0])?.like;
  return like !== undefined && isRoofMaterial(like) ? like : own;
}

/**
 * The ways a roof may hold its panels, the first one its start, by its mounting family and its
 * material as `roofMaterialLike` reads it: a stone slab is never drilled (it takes little bending), and
 * a roof garden's plants need its floor, so on a slope nothing lies on it — an engineer draws its frame.
 */
export function holdsFor(
  mounting: RoofMounting,
  sloped: boolean,
  material: RoofMaterial,
): readonly KnownHold[] {
  if (material === 'roof_garden' && sloped) return [];
  const holds = sloped && mounting !== 'none' ? (['flat_on'] as const) : FLAT_HOLDS[mounting];
  return material === 'stone_slab' ? holds.filter((hold) => hold !== 'bolted') : holds;
}

/** A roof that slopes less than this is as good as level. */
const LEVEL_DEG = 1;

/** Whether a row lies flat on a sloped side: it has no turn and no tilt of its own, and touches the next. */
export const liesOnSlope = (hold: PanelHold, slopeDeg: number): boolean =>
  hold === 'flat_on' && slopeDeg > LEVEL_DEG;

/** The hold a roof takes when `asked` is wanted: that one where its material allows it. */
export function holdOn(
  mounting: RoofMounting,
  sloped: boolean,
  material: RoofMaterial,
  asked: PanelHold | null,
): KnownHold | null {
  const holds = holdsFor(mounting, sloped, material);
  return holds.find((hold) => hold === asked) ?? holds[0] ?? null;
}

/** The low edge a hold starts at, over the surface. */
export function lowOf(hold: KnownHold, facts: PanelMarketFacts): number {
  if (hold === 'flat_on') return facts.lowSlopedM;
  if (hold === 'weights') return facts.lowWeightsM;
  return hold === 'walk_under' ? facts.walkUnderM : facts.lowFlatM;
}

/** Blocks and weights carry a frame up to this low edge. */
const BY_MASS_TO_M = 1.5;
/** A panel that lies on its roof stands this high over it at most. */
const LIES_TO_M = 0.5;

/** The highest low edge a row may stand at on a hold; a frame on blocks is bolted down on its way up. */
export function highestLowOf(hold: PanelHold, { walkUnderMaxM }: PanelMarketFacts): number {
  if (hold === 'flat_on') return LIES_TO_M;
  return hold === 'weights' ? BY_MASS_TO_M : walkUnderMaxM;
}

/** Whether a row may be raised over a thing: a roof that takes no bolt raises none. */
export const risesOver = (hold: PanelHold): boolean => hold !== 'flat_on' && hold !== 'weights';

/** The hold a row stands on at a height: a frame too tall for its blocks is bolted down. */
export const holdAt = (hold: PanelHold, lowM: number): PanelHold =>
  hold === 'blocks' && lowM > BY_MASS_TO_M + 1e-9 ? 'bolted' : hold;

/** What says how high a row stands: the market's heights, the panels, and the rows it may stand behind. */
export interface TallFacts {
  readonly facts: PanelMarketFacts;
  readonly kinds: readonly PanelKind[];
  readonly among: readonly RowDraft[];
}

/** A height this much over where a row starts is a step of a saved number, not a raise. */
const STEP_M = 0.02;
const RADIANS = Math.PI / 180;

const kindOf = (row: RowDraft, kinds: readonly PanelKind[]) =>
  kinds.find(({ id }) => id === row.kind)?.spec ?? null;

/**
 * The row a row stands behind in one table: a table of two ways is saved as two rows on one plane, and
 * the one behind starts where the first ends. `undefined` for a row that leads its table, or stands alone.
 */
export function tableFrontOf<Row extends RowDraft>(
  row: RowDraft,
  { kinds, among }: Pick<TallFacts, 'kinds'> & { readonly among: readonly Row[] },
): Row | undefined {
  const low = row.low.metres;
  const slant = Math.sin(row.tilt.degrees * RADIANS);
  return among.find((each) => {
    if (each === row || each.on !== row.on || each.way === row.way) return false;
    if (Math.abs(each.turnDeg - row.turnDeg) > 0.1 || each.tilt.degrees !== row.tilt.degrees)
      return false;
    const spec = kindOf(each, kinds);
    const size = spec === null ? null : panelSizeOf(spec, each.way);
    if (size === null) return false;
    const deepM = size.upM + each.gap.metres;
    const apart = Math.hypot(each.at.east - row.at.east, each.at.north - row.at.north);
    return (
      Math.abs(low - each.low.metres - deepM * slant) < STEP_M &&
      apart < Math.max(deepM, row.across * size.alongM)
    );
  });
}

/** The low edge of the table a row stands in: the front row's, for the row behind it. */
const tableLowM = (row: RowDraft, tall: TallFacts): number =>
  tableFrontOf(row, tall)?.low.metres ?? row.low.metres;

/** The holds that stand a row on legs of its own. */
const STANDING: readonly KnownHold[] = ['blocks', 'bolted', 'weights'];

/** Whether a hold stands a row on a low frame: not flat on a roof, nor high enough to walk under. */
export const onLowFrame = (hold: RowDraft['hold']): boolean =>
  STANDING.some((each) => each === hold);

/** Whether a row stands on a tall frame: people walk under it, or it was raised over where it starts. */
export function standsTall(row: RowDraft, tall: TallFacts): boolean {
  if (row.hold === 'walk_under') return true;
  const hold = STANDING.find((each) => each === row.hold);
  if (hold === undefined) return false;
  const most = lowOf(hold, tall.facts) + STEP_M;
  return row.low.metres > most && tableLowM(row, tall) > most;
}

/** The panels on tall frames, and the highest of their low edges; `null` with none. */
export function tallIn(
  rows: readonly RowDraft[],
  facts: TallFacts,
): { readonly count: number; readonly lowM: number } | null {
  const tall = rows.filter((row) => standsTall(row, facts));
  if (tall.length === 0) return null;
  return { count: panelsInRows(tall), lowM: Math.max(...tall.map((row) => row.low.metres)) };
}

const DEGREES = 180 / Math.PI;
const QUARTER = 90;
const FULL_TURN = 360;

/**
 * The way rows look when they run with the house: square to its walls, and of the four ways that are,
 * the one nearest the sun's side of the sky.
 */
export function houseTurnOf(corners: readonly GroundPoint[], equatorDeg: number): number {
  // Every wall votes with its length for its direction, a quarter turn being the same house.
  let east = 0;
  let north = 0;
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length] as GroundPoint;
    const e = to.east - from.east;
    const n = to.north - from.north;
    const length = Math.hypot(e, n);
    const four = 4 * Math.atan2(e, n);
    east += length * Math.sin(four);
    north += length * Math.cos(four);
  });
  const wall = (Math.atan2(east, north) * DEGREES) / 4;
  const turns = [0, 1, 2, 3].map((k) => (wall + k * QUARTER + 2 * FULL_TURN) % FULL_TURN);
  const off = (turn: number) => {
    const apart = Math.abs(turn - equatorDeg) % FULL_TURN;
    return Math.min(apart, FULL_TURN - apart);
  };
  const best = turns.reduce((near, turn) => (off(turn) < off(near) - 1e-9 ? turn : near));
  return Math.round(best * 10) / 10;
}
