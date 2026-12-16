import type { StudioDocument } from './document';
import { type GroundPoint, savedPoint } from './ground';
import type { History } from './history';
import type { SteelUse, SteelWalk, WALK_PIECES } from './steel-ground';
import { isWalkId, type WalkId, walkIdOf } from './steel-ids';
import { STEEL_WALK_POINTS_MAX, STEEL_WALK_POINTS_MIN, STEEL_WALKS_MAX } from './steel-values';
import type { WalkDraft } from './steel-walks-drafts';
import { alongOf, apart, lengthOf, nearestOn } from './steel-walks-site';

/**
 * What a person does to the walkways (`T-M05-005`): add the ones offered or
 * drawn, change one or all, pull an end or a corner, add a corner, split one with a piece between, join
 * two at a T, take one away; and say how often people come. Each takes the design and gives the next, one
 * Undo step; `null` where it cannot be done: no steel yet, past the most a design holds. Putting the
 * first offer off is kept too, but quietly: it changes no part of the steel itself, so it is no Undo
 * step.
 */

type Piece = (typeof WALK_PIECES)[number];

const withWalks = (
  document: StudioDocument,
  change: (walks: readonly SteelWalk[]) => readonly SteelWalk[] | null,
): StudioDocument | null => {
  const steel = document.steel;
  if (steel === undefined) return null;
  const walks = change(steel.walks);
  return walks === null ? null : { ...document, steel: { ...steel, walks } };
};

const saved = (line: readonly GroundPoint[]) => line.map(savedPoint);

/** The next `count` ids, past the highest a walkway of the design holds. */
function freshIds(walks: readonly SteelWalk[], count: number): WalkId[] | null {
  const top = walks.reduce((most, walk) => {
    const n = Number.parseInt(walk.id.slice(1), 10);
    return isWalkId(walk.id) && n > most ? n : most;
  }, 0);
  const ids = Array.from({ length: count }, (_, i) => walkIdOf(top + 1 + i));
  return ids.every((id): id is WalkId => id !== null) ? ids : null;
}

/** The walkways offered or drawn, each with its own id: the ids given, in their order. */
export function walksAdded(
  document: StudioDocument,
  drafts: readonly WalkDraft[],
): { readonly document: StudioDocument; readonly ids: readonly WalkId[] } | null {
  const walks = document.steel?.walks ?? [];
  if (drafts.length === 0 || walks.length + drafts.length > STEEL_WALKS_MAX) return null;
  const ids = freshIds(walks, drafts.length);
  if (ids === null) return null;
  const made = drafts.map(
    (draft, i): SteelWalk => ({
      ...draft,
      id: ids[i] as WalkId,
      line: saved(draft.line),
      ...(draft.up === undefined ? {} : { up: { ...draft.up, at: savedPoint(draft.up.at) } }),
    }),
  );
  const next = withWalks(document, (now) => [...now, ...made]);
  return next === null ? null : { document: next, ids };
}

/** One walkway changed; the others stay. */
export const walkChanged = (
  document: StudioDocument,
  id: WalkId,
  change: (walk: SteelWalk) => SteelWalk,
): StudioDocument | null =>
  withWalks(document, (walks) =>
    walks.some((walk) => walk.id === id)
      ? walks.map((walk) => (walk.id === id ? change(walk) : walk))
      : null,
  );

/** *All walkways*: each changed the same way. */
export const walksChanged = (
  document: StudioDocument,
  change: (walk: SteelWalk) => SteelWalk,
): StudioDocument | null => withWalks(document, (walks) => walks.map(change));

/** A walkway taken away, and every join to it with it. */
export const walkRemoved = (document: StudioDocument, id: WalkId): StudioDocument | null =>
  withWalks(document, (walks) =>
    walks.some((walk) => walk.id === id)
      ? walks
          .filter((walk) => walk.id !== id)
          .map((walk) => {
            const joins = walk.joins?.filter((join) => join.walk !== id);
            if (walk.joins === undefined || joins?.length === walk.joins.length) return walk;
            const { joins: _gone, ...rest } = walk;
            return joins !== undefined && joins.length > 0 ? { ...rest, joins } : rest;
          })
      : null,
  );

/** An end or a corner pulled to a new place. */
export const walkPointMoved = (
  document: StudioDocument,
  id: WalkId,
  index: number,
  to: GroundPoint,
): StudioDocument | null =>
  walkChanged(document, id, (walk) =>
    index < 0 || index >= walk.line.length
      ? walk
      : { ...walk, line: walk.line.map((at, i) => (i === index ? savedPoint(to) : at)) },
  );

/** *Add corner*: a new corner in the middle of the stretch after `after`, or at `at`. */
export function walkCornerAdded(
  document: StudioDocument,
  id: WalkId,
  after: number,
  at?: GroundPoint,
): StudioDocument | null {
  const walk = document.steel?.walks.find((one) => one.id === id);
  if (walk === undefined || walk.line.length >= STEEL_WALK_POINTS_MAX) return null;
  const a = walk.line[after];
  const b = walk.line[after + 1];
  if (a === undefined || b === undefined) return null;
  const corner = at ?? { east: (a.east + b.east) / 2, north: (a.north + b.north) / 2 };
  const line = [
    ...walk.line.slice(0, after + 1),
    savedPoint(corner),
    ...walk.line.slice(after + 1),
  ];
  return walkChanged(document, id, (one) => ({ ...one, line }));
}

/** A corner taken out; a walkway keeps its two ends at least. */
export const walkCornerRemoved = (
  document: StudioDocument,
  id: WalkId,
  index: number,
): StudioDocument | null =>
  walkChanged(document, id, (walk) =>
    walk.line.length <= STEEL_WALK_POINTS_MIN
      ? walk
      : { ...walk, line: walk.line.filter((_, i) => i !== index) },
  );

/** A line cut `m` along it: the stretch before, and the stretch after. */
function cutAt(line: readonly GroundPoint[], m: number): readonly [GroundPoint[], GroundPoint[]] {
  const cut = savedPoint(alongOf(line, m).at);
  let walked = 0;
  let index = 1;
  for (; index < line.length; index++) {
    walked += apart(line[index - 1] as GroundPoint, line[index] as GroundPoint);
    if (walked >= m) break;
  }
  return [
    [...line.slice(0, index), cut],
    [cut, ...line.slice(index)],
  ];
}

const centimetres = (m: number) => Math.round(m * 100) / 100;

/**
 * *Split here*: the walkway cut at the point of its line nearest `at`, into two stretches with their own
 * choices, joined by `piece` (a step, stairs, a ladder or a bridge, counted). The second stretch takes the
 * next id; the way up stays with the stretch it stands at, and each join with the stretch it lies on.
 */
export function walkSplit(
  document: StudioDocument,
  id: WalkId,
  at: GroundPoint,
  piece: Piece,
): { readonly document: StudioDocument; readonly id: WalkId } | null {
  const walks = document.steel?.walks ?? [];
  const walk = walks.find((one) => one.id === id);
  const [second] = freshIds(walks, 1) ?? [];
  if (walk === undefined || second === undefined || walks.length >= STEEL_WALKS_MAX) return null;
  const { m } = nearestOn(walk.line, at);
  // Each stretch is a walk long at least: a split at an end is no split.
  if (m < SPLIT_LEAST_M || lengthOf(walk.line) - m < SPLIT_LEAST_M) return null;
  const [firstLine, secondLine] = cutAt(walk.line, m);
  const { up, joins = [], ...rest } = walk;
  const upFirst =
    up === undefined || nearestOn(firstLine, up.at).off <= nearestOn(secondLine, up.at).off;
  const later = joins
    .filter((join) => join.at > m)
    .map((join) => ({ ...join, at: centimetres(join.at - m) }));
  const first: SteelWalk = {
    ...rest,
    line: firstLine,
    edges: { ...walk.edges, end: 'none' },
    joins: [...joins.filter((join) => join.at <= m), { walk: second, at: centimetres(m), piece }],
    ...(up !== undefined && upFirst ? { up } : {}),
  };
  const next: SteelWalk = {
    ...rest,
    id: second,
    line: secondLine,
    edges: { ...walk.edges, start: 'none' },
    ...(later.length > 0 ? { joins: later } : {}),
    ...(up !== undefined && !upFirst ? { up } : {}),
  };
  const made = withWalks(document, (now) =>
    now.flatMap((one) => (one.id === id ? [first, next] : [one])),
  );
  return made === null ? null : { document: made, id: second };
}
/** Each stretch of a split is at least this long. */
const SPLIT_LEAST_M = 0.5;

/** Two walkways joined at a T where `b`'s nearest end meets `a`: their rails open there, the grating counted once. */
export function walksJoined(document: StudioDocument, a: WalkId, b: WalkId): StudioDocument | null {
  const walks = document.steel?.walks ?? [];
  const one = walks.find((walk) => walk.id === a);
  const other = walks.find((walk) => walk.id === b);
  if (one === undefined || other === undefined || a === b) return null;
  const ends = [other.line[0], other.line[other.line.length - 1]] as GroundPoint[];
  const near = ends.map((end) => nearestOn(one.line, end)).sort((p, q) => p.off - q.off)[0];
  if (near === undefined || (one.joins ?? []).some((join) => join.walk === b)) return null;
  return walkChanged(document, a, (walk) => ({
    ...walk,
    joins: [...(walk.joins ?? []), { walk: b, at: Math.round(near.m * 100) / 100 }],
  }));
}

/** How often people come, and for how long: asked once a design. */
export const steelUseSet = (document: StudioDocument, use: SteelUse): StudioDocument | null =>
  document.steel === undefined ? null : { ...document, steel: { ...document.steel, use } };

/**
 * *Not now* on the first walkway offer, kept so it waits under All steel and is not asked again
 * (`E26`).
 */
export const walksPutOff = (document: StudioDocument): StudioDocument | null => {
  const steel = document.steel;
  if (steel === undefined) return null;
  return steel.walkLater === true
    ? document
    : { ...document, steel: { ...steel, walkLater: true } };
};

/**
 * *Not now* written into every state of the history that has steel, not as an Undo step: an Undo or a
 * Redo never lands on a state that asks the offer again. The same history when nothing changes.
 */
export function historyWithWalksPutOff(history: History<StudioDocument>): History<StudioDocument> {
  const putOff = (state: StudioDocument) => walksPutOff(state) ?? state;
  const present = putOff(history.present);
  const past = history.past.map(putOff);
  const future = history.future.map(putOff);
  const same =
    present === history.present &&
    past.every((state, i) => state === history.past[i]) &&
    future.every((state, i) => state === history.future[i]);
  return same ? history : { ...history, past, present, future };
}
