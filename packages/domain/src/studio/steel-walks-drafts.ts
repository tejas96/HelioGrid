import type { SteelMarketFacts } from '../format/steel-facts';
import type { GroundPoint } from './ground';
import type { SteelUse, SteelWalk } from './steel-ground';
import {
  type WalkKindName,
  walkFixFirst,
  walkFloorStands,
  walkMadeFirst,
  walkRaised,
  walkRoofFragile,
  walkStartOf,
} from './steel-walks-kinds';
import type { WalkLane } from './steel-walks-lanes';
import type { WalkStand } from './steel-walks-reach';
import { walkGuardOf } from './steel-walks-rules';
import { apart, type WalkRoof, type WalkSite } from './steel-walks-site';

/**
 * A walkway as the studio first lays it (`T-M05-005`, §7.6): its kind's own fixing and material, the width
 * and the way up how often people come sets, rails on both sides and closed ends on a raised one, the
 * market's hand rails on the way in. Nothing here is saved until a person says yes.
 */

/** A walkway as it is offered or drawn: everything but its id, given once a person adds it. */
export type WalkDraft = Omit<SteelWalk, 'id'>;

/** What a walkway's draft reads of the design and the market. */
export interface WalkDraftFacts {
  readonly site: WalkSite;
  readonly walkway: SteelMarketFacts['walkway'];
  readonly use: SteelUse | undefined;
}

/** What the offer stands for, as its card names it. */
export type WalkOffersLook = 'floor' | 'sheet' | 'cover' | 'tiles' | 'fragile' | 'tall';

/** A raised walkway's grating stands this far under the low edge of the row it serves: ours, confirm. */
const UNDER_LOW_M = 0.3;
const STEP_M = 0.05;
/** A leg this near the walkway's line can carry a bracket. */
const LEG_NEAR_M = 1;
const TILE_LIKE = new Set(['slate', 'asphalt_shingle']);

export const systemMetres = (metres: number) => ({ metres, setBy: 'system' as const });
const floorDown = (metres: number) => Math.max(0, Math.floor(metres / STEP_M) * STEP_M);

export function walkLookOf(roof: WalkRoof, tall: boolean): WalkOffersLook {
  if (tall) return 'tall';
  if (walkRoofFragile(roof)) return 'fragile';
  if (walkFloorStands(roof)) return 'floor';
  if (roof.material === 'membrane' || roof.material === 'gravel_built_up') return 'cover';
  if (roof.material.endsWith('tile') || TILE_LIKE.has(roof.material)) return 'tiles';
  return 'sheet';
}

const OPEN = { left: 'none', right: 'none', start: 'none', end: 'none' } as const;
const NO_TOE = { left: false, right: false } as const;

/** A raised walkway's rails on both sides and closed ends, toe boards; the way in's hand rails; else none. */
function edgesOf(raised: boolean, handRails: boolean): WalkDraft['edges'] {
  if (raised)
    return {
      left: 'rail',
      right: 'rail',
      start: 'rail',
      end: 'rail',
      toe: { left: true, right: true },
    };
  return handRails
    ? { ...OPEN, left: 'rail', right: 'rail', toe: NO_TOE }
    : { ...OPEN, toe: NO_TOE };
}

/** The end of a line nearer the roof's door, else its first. */
function endNear(line: readonly GroundPoint[], door: GroundPoint | undefined): GroundPoint {
  const first = line[0] as GroundPoint;
  const last = line[line.length - 1] as GroundPoint;
  return door === undefined || apart(first, door) <= apart(last, door) ? first : last;
}

/**
 * A walkway's way up: a raised one's stairs or ladder at the end nearer the door, with its gate; the way
 * in's door, or the ladder at a way up a person marked; none for the others.
 */
function upOf(
  facts: WalkDraftFacts,
  roof: WalkRoof,
  line: readonly GroundPoint[],
  heightM: number | null,
  wayIn: boolean,
): WalkDraft['up'] {
  const { walkway } = facts;
  const ups = facts.site.ups.filter((up) => up.on === roof.id);
  const door = ups.find((up) => up.door) ?? ups[0];
  if (heightM !== null) {
    const kind = walkStartOf(facts.use, walkway).up;
    const guard = walkGuardOf(heightM, walkway.rule, walkway.build);
    return { kind, at: endNear(line, door?.at), guard, gate: true };
  }
  if (!wayIn || door === undefined) return undefined;
  if (door.door) return { kind: 'door', at: door.at, guard: 'none', gate: false };
  const guard = walkGuardOf(roof.upM, walkway.rule, walkway.build);
  return { kind: 'ladder', at: door.at, guard, gate: false };
}

/** A walkway's draft along a line, each part as its kind starts. */
export function walkDraftOf(
  facts: WalkDraftFacts,
  roof: WalkRoof,
  line: readonly GroundPoint[],
  kind: WalkKindName,
  extra: { readonly widthM: number; readonly lowM: number | null; readonly wayIn: boolean },
): WalkDraft {
  const raised = walkRaised(kind);
  const heightM = raised ? floorDown((extra.lowM ?? UNDER_LOW_M) - UNDER_LOW_M) : null;
  const legsNear = facts.site.legs.some(
    (leg) => leg.on === roof.id && line.some((at) => apart(at, leg.at) <= LEG_NEAR_M),
  );
  const handRails = extra.wayIn && facts.walkway.rule?.wayIn?.rails === true;
  const up = upOf(facts, roof, line, heightM, extra.wayIn);
  return {
    on: roof.id,
    line,
    kind,
    made: walkMadeFirst(kind),
    widthM: systemMetres(extra.widthM),
    ...(heightM === null ? {} : { heightM: systemMetres(heightM) }),
    fix: walkFixFirst(kind, legsNear),
    edges: edgesOf(raised, handRails),
    ...(up === undefined ? {} : { up }),
  };
}

/** Each stretch of the walkways a design has, as lanes: what they cover is not offered again. */
export const walkLanesOf = (walks: readonly SteelWalk[]): WalkLane[] =>
  walks.flatMap((walk) =>
    walk.line.slice(1).map((to, i) => ({
      on: walk.on,
      why: 'beside' as const,
      rows: [],
      line: [walk.line[i] as GroundPoint, to],
      freeM: null,
      tall: false,
    })),
  );

/** Where a person stands on a walkway: along its middle, half its width either side. */
export const walkStandOf = (walk: Pick<SteelWalk, 'on' | 'line' | 'widthM'>): WalkStand => ({
  on: walk.on,
  line: walk.line,
  halfM: walk.widthM.metres / 2,
});
