import {
  type GroundPoint,
  linesAdded,
  type SteelMarketFacts,
  type SteelWalk,
  type StudioDocument,
  safetyRemoved,
  WALK_KIND_PARTS,
  type WalkFix,
  type WalkKindName,
  type WalkSite,
  walkChanged,
  walkFixFirst,
  walkGuardOf,
  walkMadeFirst,
  walkRaised,
  walkStartOf,
  walksChanged,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { WalkEdgeChoice } from './steel-walks-view';

/**
 * One walkway's choices as changes of the design (`T-M05-005`): each takes the walkway as it
 * stands and gives it changed, so *This walkway* and *All walkways* make the same change. A lifeline is
 * the Panels step's own part: choosing it runs one along the walkway, in the same Undo step.
 */

/** A raised walkway's grating stands this far under the low edge of the row nearest it: ours, confirm. */
const UNDER_LOW_M = 0.3;
const STEP_M = 0.05;
/** A leg this near the line can carry a bracket. */
const LEG_NEAR_M = 1;
/** A lifeline's ends lie this near the walkway's own corners. */
const SAME_M = 0.05;

const person = (metres: number) => ({
  metres: Math.round(metres * 100) / 100,
  setBy: 'person' as const,
});
const near = (a: GroundPoint, b: GroundPoint) =>
  Math.hypot(a.east - b.east, a.north - b.north) <= SAME_M;

/** The height a raised walkway starts at under the nearest tall row of its roof. */
function raisedStartM(walk: SteelWalk, site: WalkSite): number {
  const tall = site.rows.filter((row) => row.on === walk.on && row.tall);
  const lowM = tall.length === 0 ? null : Math.min(...tall.map((row) => row.lowM));
  return lowM === null ? 0 : Math.max(0, Math.floor((lowM - UNDER_LOW_M) / STEP_M) * STEP_M);
}

/** Another kind: its own fixing, a material it may be made of, a height for a raised one, closed rails. */
export function kindChanged(walk: SteelWalk, kind: WalkKindName, site: WalkSite): SteelWalk {
  const parts = WALK_KIND_PARTS[kind];
  const legsNear = site.legs.some(
    (leg) =>
      leg.on === walk.on &&
      walk.line.some(
        (at) => Math.hypot(at.east - leg.at.east, at.north - leg.at.north) <= LEG_NEAR_M,
      ),
  );
  const made =
    typeof walk.made === 'object' || (parts.made as readonly string[]).includes(walk.made)
      ? walk.made
      : walkMadeFirst(kind);
  const { heightM, ...rest } = walk;
  const raised = walkRaised(kind);
  const edges: SteelWalk['edges'] = raised
    ? { left: 'rail', right: 'rail', start: 'rail', end: 'rail', toe: { left: true, right: true } }
    : walk.edges;
  return {
    ...rest,
    kind,
    made,
    fix: walkFixFirst(kind, legsNear),
    edges,
    ...(raised ? { heightM: heightM ?? person(raisedStartM(walk, site)) } : {}),
  };
}

/** A fixing the walkway's kind takes; another kind's fixing changes nothing. */
export const fixChanged = (walk: SteelWalk, fix: WalkFix): SteelWalk =>
  (WALK_KIND_PARTS[walk.kind as WalkKindName]?.fixes as readonly string[] | undefined)?.includes(
    fix,
  ) === true
    ? { ...walk, fix }
    : walk;

export const widthChanged = (walk: SteelWalk, metres: number): SteelWalk => ({
  ...walk,
  widthM: person(metres),
});

/** A raised walkway's height; the walkway's way up follows with its guard. */
export function heightChanged(walk: SteelWalk, metres: number, facts: SteelMarketFacts): SteelWalk {
  if (!walkRaised(walk.kind)) return walk;
  const up = walk.up;
  const guard = walkGuardOf(metres, facts.walkway.rule, facts.walkway.build);
  return {
    ...walk,
    heightM: person(metres),
    ...(up === undefined ? {} : { up: { ...up, guard } }),
  };
}

/** An edge: no rail, a rail, a rail with a toe board; a lifeline is no edge, the side stays open. */
export function edgeChanged(
  walk: SteelWalk,
  side: 'left' | 'right',
  choice: WalkEdgeChoice,
): SteelWalk {
  const rail = choice === 'rail' || choice === 'toe';
  return {
    ...walk,
    edges: {
      ...walk.edges,
      [side]: rail ? 'rail' : 'none',
      toe: { ...walk.edges.toe, [side]: choice === 'toe' },
    },
  };
}

export const endChanged = (walk: SteelWalk, end: 'start' | 'end', closed: boolean): SteelWalk => ({
  ...walk,
  edges: { ...walk.edges, [end]: closed ? 'rail' : 'none' },
});

/**
 * The way up: a ladder or stairs at the end nearer the old one, or the roof door; with the guard the rule
 * asks for its climb and a self-closing gate at its top. `null` takes it away.
 */
export function upChanged(
  walk: SteelWalk,
  kind: 'ladder' | 'stairs' | 'door' | null,
  facts: SteelMarketFacts,
  roofUpM: number,
): SteelWalk {
  const { up, ...rest } = walk;
  if (kind === null) return rest;
  const at = up?.at ?? (walk.line[0] as GroundPoint);
  const climbM = walk.heightM?.metres ?? roofUpM;
  const guard =
    kind === 'door' ? 'none' : walkGuardOf(climbM, facts.walkway.rule, facts.walkway.build);
  return { ...rest, up: { kind, at, guard, gate: kind !== 'door' && walk.heightM !== undefined } };
}

/**
 * The Panels step's wires of a walkway's lifeline, by id: those it keeps; a walkway saved before it
 * kept them, those that run along its line, stretch by stretch.
 */
function wiresOf(document: StudioDocument, walk: SteelWalk): readonly string[] {
  if (walk.wires !== undefined) return walk.wires;
  return (document.panels?.safety.lines ?? [])
    .filter(
      (line) =>
        line.on === walk.on &&
        line.kind === 'lifeline' &&
        walk.line.some((a, i) => {
          const b = walk.line[i + 1];
          return (
            b !== undefined &&
            ((near(line.from, a) && near(line.to, b)) || (near(line.from, b) && near(line.to, a)))
          );
        }),
    )
    .map((line) => line.id);
}

/** A walkway with no lifeline named on it. */
const unguarded = ({ restraint: _first, wires: _all, ...walk }: SteelWalk): SteelWalk => walk;

/**
 * A lifeline along the walkway, one wire a stretch, kept as the Panels step keeps its own, its wires'
 * ids kept on the walkway; or taken away with every wire.
 */
export function lifelineSet(
  document: StudioDocument,
  id: SteelWalk['id'],
  on: boolean,
): StudioDocument | null {
  const walk = document.steel?.walks.find((one) => one.id === id);
  if (walk === undefined) return null;
  if (on) {
    if (walk.restraint !== undefined) return document;
    const lines = walk.line.slice(1).map((to, i) => ({
      id: aKey(),
      on: walk.on,
      kind: 'lifeline' as const,
      from: walk.line[i] as GroundPoint,
      to,
    }));
    const withLines = linesAdded(document, lines);
    const first = lines[0];
    if (withLines === null || first === undefined) return null;
    const wires = lines.map((line) => line.id);
    return walkChanged(withLines, id, (one) => ({ ...one, restraint: first.id, wires }));
  }
  const cleared = wiresOf(document, walk).reduce(
    (now, wire) => safetyRemoved(now, { kind: 'lifeline', id: wire }),
    document,
  );
  return walkChanged(cleared, id, unguarded);
}

/**
 * A change of walkways' paths (a point pulled, a corner, a split) with the lifeline of each guarded
 * one laid again along its new path, in the same change: a wire never stays where the walkway was.
 * `walks` are the walkways the change leaves guarded, by id: a split names both stretches.
 */
export function pathChanged(
  document: StudioDocument,
  id: SteelWalk['id'],
  change: (
    now: StudioDocument,
  ) => { readonly document: StudioDocument; readonly walks: readonly SteelWalk['id'][] } | null,
): StudioDocument | null {
  const walk = document.steel?.walks.find((one) => one.id === id);
  if (walk?.restraint === undefined) return change(document)?.document ?? null;
  const freed = lifelineSet(document, id, false);
  const changed = freed === null ? null : change(freed);
  if (changed === null) return null;
  return changed.walks.reduce<StudioDocument | null>(
    (now, each) => (now === null ? null : lifelineSet(now, each, true)),
    changed.document,
  );
}

/** A change to this walkway, or to every walkway with *All walkways*. */
export const changedBy = (
  document: StudioDocument,
  id: SteelWalk['id'],
  all: boolean,
  change: (walk: SteelWalk) => SteelWalk,
): StudioDocument | null =>
  all ? walksChanged(document, change) : walkChanged(document, id, change);

/** The start width and way up how often people come sets, for a walkway nobody changed. */
export function startApplied(
  walk: SteelWalk,
  facts: SteelMarketFacts,
  use: Parameters<typeof walkStartOf>[0],
): SteelWalk {
  // A width a person set stays, and so does the way in's, which the market's rule sets.
  if (walk.widthM.setBy === 'person' || walk.up?.kind === 'door') return walk;
  const start = walkStartOf(use, facts.walkway);
  const up = walk.up;
  const kind = up === undefined || up.kind === 'door' ? up?.kind : start.up;
  return {
    ...walk,
    widthM: { metres: start.widthM, setBy: 'system' },
    ...(up === undefined || kind === undefined ? {} : { up: { ...up, kind } }),
  };
}
