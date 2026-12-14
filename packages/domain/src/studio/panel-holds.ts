import type { PanelMarketFacts } from '../format/panel-facts';
import type { GroundPoint } from './ground';
import type { KnownHold, RowDraft } from './panel-layout';
import { panelsInRows } from './panel-rows';
import type { PanelHold } from './panels';
import type { RoofMounting } from './roof-material';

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

/** The ways a roof may hold its panels, the first one its start. */
export const holdsFor = (mounting: RoofMounting, sloped: boolean): readonly KnownHold[] =>
  sloped && mounting !== 'none' ? ['flat_on'] : FLAT_HOLDS[mounting];

/** The hold a roof takes when `asked` is wanted: that one where its material allows it. */
export function holdOn(
  mounting: RoofMounting,
  sloped: boolean,
  asked: PanelHold | null,
): KnownHold | null {
  const holds = holdsFor(mounting, sloped);
  return holds.find((hold) => hold === asked) ?? holds[0] ?? null;
}

/** The low edge a hold starts at, over the surface. */
export function lowOf(hold: KnownHold, facts: PanelMarketFacts): number {
  if (hold === 'flat_on') return facts.lowSlopedM;
  if (hold === 'weights') return facts.lowWeightsM;
  return hold === 'walk_under' ? facts.walkUnderM : facts.lowFlatM;
}

/** Blocks carry a frame up to this low edge; a taller one is bolted down. */
const BLOCKS_UP_TO_M = 1.5;

/** The hold a row stands on at a height: a tall frame never stands on blocks alone. */
export const holdAt = (hold: PanelHold, lowM: number): PanelHold =>
  hold === 'blocks' && lowM > BLOCKS_UP_TO_M + 1e-9 ? 'bolted' : hold;

/** A row lifted this much over where its roof's rows start stands on a frame an engineer signs. */
const RAISED_M = 0.3;

/** Whether a row stands on a tall frame: people walk under it, or it was lifted over something. */
export const standsTall = (
  { hold, low }: { readonly hold: PanelHold; readonly low: { readonly metres: number } },
  facts: PanelMarketFacts,
): boolean =>
  hold === 'walk_under' || (hold !== 'flat_on' && low.metres > facts.lowFlatM + RAISED_M);

/** The panels on tall frames, and the highest of their low edges; `null` with none. */
export function tallIn(
  rows: readonly RowDraft[],
  facts: PanelMarketFacts,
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
