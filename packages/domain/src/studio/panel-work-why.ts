import type { Roof } from './document';
import type { EmptyPlace, EmptyReason } from './empty-why';
import type { GroundPoint } from './ground';
import { objectsOf } from './objects-edit';
import { acrossOf, wayNow } from './panel-cross-ways';
import { holdOn } from './panel-holds';
import { leastHighOf } from './panel-lay';
import type { GroundShape, KnownHold } from './panel-layout';
import { type OfferWork, sunMapOf } from './panel-offers';
import { lowsOn, type RoofAsk, turnOn } from './panel-offers-ask';
import { farFromRing, insideRings } from './panel-quads';
import { edgeInOf, type PanelRoom, type RoofRooms, seenAlong } from './panel-room';
import { holdsPanel, sidePoint, underLimit } from './panel-sides';
import { roundRows } from './panel-stays';
import { sunSidesOn } from './panel-sun-side';
import { betweenRows } from './panel-work-between';
import { edgeNear, edgesAt, freeGroundAt, holds, stripBeside } from './panel-work-ground';
import { litRound } from './panel-work-lit';
import { oneAlone } from './panel-work-one';
import { roomUnder } from './panel-work-room';
import type { PanelKind, PanelRow } from './panels';
import type { FaceEdge } from './roof-faces';
import { roofKindOf, standsOn } from './roof-kind';
import { shapeOf, shared, without } from './roof-polygons';
import type { SceneFace } from './roof-scene';
import { objectKeepClearOf } from './site-objects';

/**
 * Why is this empty (`T-M05-004`, S6 to S8, G13)? One place of a roof, read against what keeps panels
 * off it, the nearest reason first: the roof itself, what stands there, its edge, a way, the shade.
 */

export interface EmptyAsk {
  readonly on: string;
  readonly at: GroundPoint;
  /** How far a finger may be off the place it means, on the ground. */
  readonly reachM: number;
  readonly rows: readonly PanelRow[];
  readonly kinds: readonly PanelKind[];
  /** The panel the step lays with, and how it lays this roof. */
  readonly kind: PanelKind;
  readonly ask: RoofAsk;
}

const PERCENT = 100;

/** A place read on one room of its roof. */
interface Read {
  readonly work: OfferWork;
  readonly asked: EmptyAsk;
  readonly rooms: RoofRooms;
  readonly room: PanelRoom;
  readonly roof: Roof;
  readonly hold: KnownHold;
  /** The rows on this roof. */
  readonly rows: readonly PanelRow[];
}

type Found = Pick<EmptyPlace, 'reason' | 'ground'>;
const found = (reason: EmptyReason, ground: readonly GroundShape[]): Found => ({ reason, ground });

/** A side that is off: by a person, or because it gets too little of the sun the best one gets. */
function sideOff({ work, asked, rooms, room, roof }: Read): Found | null {
  if (room.side === null) return null;
  const shareOf = (each: PanelRoom) => work.planeShare(each.ground.slopeDeg, each.ground.downDeg);
  const best = Math.max(
    0,
    ...rooms.rooms.filter((each) => holdsPanel(each, asked.kind)).map(shareOf),
  );
  const { sidesOff } = asked.ask;
  const isOff = (each: PanelRoom) =>
    sidesOff === undefined
      ? underLimit(shareOf(each), best, work.input.panel.sideLimitPercent)
      : sidesOff.some((at) => insideRings(at, [...each.usable]));
  if (!isOff(room)) return null;
  const others = rooms.rooms.filter((each) => each !== room && isOff(each)).map(sidePoint);
  const face = work.input.scene.faces.filter((each) => each.roof === room.roof)[room.side];
  // Never rounded up to the limit it is under.
  const percent = Math.floor((shareOf(room) / (best || 1)) * PERCENT);
  return found({ kind: 'side_off', percent, others }, [
    { outer: face?.corners ?? roof.corners, holes: face?.holes ?? [] },
  ]);
}

/** What stands there, or is kept free there: the smallest piece of ground where two lie over each other. */
function standsThere({ work, asked, room }: Read): Found | null {
  const over = room.blocks
    .filter((block) => insideRings(asked.at, [block.ring]))
    .sort((a, b) => farFromRing(asked.at, a.ring) - farFromRing(asked.at, b.ring));
  const [block] = over;
  if (block === undefined) return null;
  const id = block.id ?? '';
  const object = objectsOf(work.input.document).find((each) => each.id === id);
  const ground = [shapeOf(block.ring)];
  const { walkUnderMaxM } = work.input.panel;
  switch (block.why) {
    case 'thing': {
      const overM =
        block.overM !== undefined && block.overM <= walkUnderMaxM + 1e-9 ? block.overM : null;
      const gapM = object === undefined ? 0 : objectKeepClearOf(object);
      return found({ kind: 'thing', thing: id, gapM, overM }, ground);
    }
    case 'opening':
      return found({ kind: 'opening', thing: id }, ground);
    case 'shed':
      return found({ kind: 'shed', roof: id }, ground);
    case 'free':
      return found({ kind: 'free', area: id }, ground);
    case 'rod':
      return found({ kind: 'rod', rod: id }, ground);
    case 'cross_way':
      return found({ kind: 'walk' }, ground);
    default:
      return found({ kind: block.why }, ground);
  }
}

/** A roof that stands on this one, whose wall the place lies beside. */
function wallBeside({ work, asked, room }: Read, farM: number): Found | null {
  const { document, panel } = work.input;
  const walls = document.roofs.filter(
    (other) => standsOn(document, other) === room.roof && roofKindOf(other) !== 'open_shed',
  );
  const near = walls
    .map((other) => ({ other, edge: edgeNear(asked.at, other.corners) }))
    .sort((a, b) => a.edge.far - b.edge.far)[0];
  if (near === undefined || near.edge.far >= farM) return null;
  const { ring } = stripBeside(near.edge, asked.at, room.usable);
  return found({ kind: 'wall', roof: near.other.id, gapM: panel.wallGapM }, [shapeOf(ring)]);
}

/**
 * The edge that keeps panels off the place: the one whose own gap reaches farthest over it, not always the
 * nearest, for a fold in a curved roof keeps none. `nearM`: how far the nearest of all is.
 */
function keepingEdge(
  { work, asked, room, roof }: Read,
  face: SceneFace | null | undefined,
  inner: readonly (readonly GroundPoint[])[],
) {
  const inOf = edgeInOf(work.input, room.roof, roof);
  const along = seenAlong(work.input.facts, room.ground);
  const edgesOn = (ring: readonly GroundPoint[], kindOf: (side: number) => FaceEdge) =>
    edgesAt(asked.at, ring).map((each) => {
      const kind = kindOf(each.side);
      const gapM = inOf(each.from, each.to, kind) * along;
      // An edge with no gap of its own keeps no panel off.
      return { ...each, kind, past: gapM > 0 ? each.far - gapM : Number.POSITIVE_INFINITY };
    });
  const edges = [
    ...edgesOn(face?.corners ?? roof.corners, (side) => face?.edges[side] ?? 'eave'),
    ...inner.flatMap((ring) => edgesOn(ring, () => 'wall')),
  ];
  return {
    edge: edges.reduce((best, each) => (each.past < best.past - 1e-9 ? each : best)),
    nearM: Math.min(...edges.map(({ far }) => far)),
  };
}

/** Outside the ground panels may use: the edge gap, the photo's spare, or a wall on the roof. */
function besideEdge(read: Read): Found | null {
  const { work, asked, room, roof } = read;
  const { at, reachM } = asked;
  if (insideRings(at, room.usable)) return null;
  const { document, panel, scene } = work.input;
  const face =
    room.side === null ? null : scene.faces.filter((each) => each.roof === room.roof)[room.side];
  const inner = [
    ...(face?.holes ?? []),
    ...document.roofs
      .filter((each) => roofKindOf(each) === 'hole' && each.partOf === roof.id)
      .map((each) => each.corners),
  ];
  const { edge, nearM } = keepingEdge(read, face, inner);
  const wall = wallBeside(read, nearM);
  if (wall !== null) return wall;
  const strip = stripBeside(edge, at, room.usable);
  const within = shared([shapeOf(strip.ring)], [shapeOf(face?.corners ?? roof.corners)]) ?? [];
  const above = document.roofs
    .filter((each) => standsOn(document, each) === room.roof)
    .map((each) => shapeOf(each.corners));
  const lit = without(within, [...usableShapes(room), ...above]) ?? within;
  const outline = edgeNear(middleOf(edge.from, edge.to), roof.corners);
  const traced = outline.far < ON_OUTLINE_M && roof.edges[outline.side] === 'traced';
  if (traced && edge.far >= strip.deepM - panel.photoSpareM - reachM) {
    return found({ kind: 'photo', side: outline.side, spareM: panel.photoSpareM }, lit);
  }
  const { kind } = edge;
  const gapM = edgeInOf(work.input, room.roof, roof, true)(edge.from, edge.to, kind);
  const fixed = outline.far >= ON_OUTLINE_M && INSIDE.has(kind);
  return found({ kind: 'edge', gapM, fixed }, lit);
}
/** The edges inside a roof. */
const INSIDE: ReadonlySet<FaceEdge> = new Set(['ridge', 'hip', 'valley']);
/** An edge this near the roof's outline is a side of it, in metres. */
const ON_OUTLINE_M = 0.05;

const middleOf = (a: GroundPoint, b: GroundPoint): GroundPoint => ({
  east: (a.east + b.east) / 2,
  north: (a.north + b.north) / 2,
});

const usableShapes = (room: PanelRoom) => room.usable.map(shapeOf);

/** A way across the rows. */
function onWayAcross({ work, asked, room, hold }: Read): Found | null {
  const turnDeg = turnOn(work.input, room, asked.ask.lie, hold === 'flat_on');
  const way = acrossOf(work.input, room, hold, turnDeg).find(({ ring }) =>
    insideRings(asked.at, [ring]),
  );
  if (way === undefined) return null;
  const { outer, holes } = { outer: way.ring, holes: [] };
  return found(
    { kind: 'walk' },
    shared([{ outer, holes }], usableShapes(room)) ?? [shapeOf(outer)],
  );
}

/** The sun side of a thing that needs the sun, where the lowest row would shade it at midwinter. */
function beforeSun({ work, asked, rooms, room, hold }: Read): Found | null {
  const { ask, kind } = asked;
  const { input } = work;
  const flatOn = hold === 'flat_on';
  const highM = leastHighOf({
    ...{ room, kind, hold, flatOn, lie: ask.lie, facts: input.panel, wayM: wayNow(input) },
    ...{ lows: lowsOn(input, rooms, ask, hold), edgeShut: false },
    ...(ask.way === undefined ? {} : { way: ask.way }),
  });
  const sides = highM === null ? [] : sunSidesOn(work, room, ask.lie, flatOn)(highM);
  const side = sides.find(({ ring }) => insideRings(asked.at, [ring]));
  if (side === undefined) return null;
  const ground = [shapeOf(side.ring)];
  return found(
    { kind: 'thing', thing: side.id ?? '', gapM: side.gapM, overM: null },
    shared(ground, usableShapes(room)) ?? ground,
  );
}

/** Less of its sun than the market takes. */
function inShade(read: Read): Found | null {
  const { work, asked, rooms, room, hold, rows } = read;
  if (asked.ask.shady === true) return null;
  const limit = work.input.panel.shadeLimitPercent / PERCENT;
  const lows = lowsOn(work.input, rooms, asked.ask, hold);
  const sun = sunMapOf(work, room, Math.min(...lows));
  const share = sun.at(asked.at);
  if (share >= limit) return null;
  const taken = [...room.blocks, ...roundRows(rows, asked.kinds, room.ground, 0)];
  const free = freeGroundAt(
    asked.at,
    room.usable,
    taken.map(({ ring }) => ring),
  );
  const shady = litOn(read, (at) => sun.at(at) < limit && free.some((shape) => holds(shape, at)));
  return found({ kind: 'shade', percent: Math.floor(share * PERCENT) }, shady);
}

/** The ground round the place where `isLit`, as one clean shape square to the house. */
const litOn = ({ work, asked, room, hold }: Read, isLit: (at: GroundPoint) => boolean) =>
  litRound(asked.at, turnOn(work.input, room, 'house', hold === 'flat_on'), isLit);

/** Nothing is in the way: the free ground there, and whether one panel alone fits on it. */
function stillOpen(read: Read): Found {
  const { asked, work, room, rows } = read;
  const ringsOf = (wayM: number) =>
    [...room.blocks, ...roundRows(rows, asked.kinds, room.ground, wayM)].map(({ ring }) => ring);
  const taken = ringsOf(wayNow(work.input));
  const free = freeGroundAt(asked.at, room.usable, taken);
  // Beside a row nothing may take its own way round: that way is lit then.
  const tables = free.length > 0 ? [] : ringsOf(0);
  const isLit = (at: GroundPoint) =>
    free.length > 0
      ? free.some((shape) => holds(shape, at))
      : insideRings(at, room.usable) && !tables.some((ring) => insideRings(at, [ring]));
  return found({ kind: 'open', one: oneAlone(read, taken) }, litOn(read, isLit));
}

/** Why a place with no panel on it is empty; `null` off the roofs. */
export function emptyPlaceOf(work: OfferWork, asked: EmptyAsk): EmptyPlace | null {
  const rooms = work.roofs.find((each) => each.on === asked.on);
  const roof = rooms === undefined ? undefined : work.input.document.roofs[rooms.roof];
  if (rooms === undefined || roof === undefined) return null;
  const said = ({ reason, ground }: Found): EmptyPlace => ({
    ...{ on: asked.on, at: asked.at, reason },
    ground: ground.length > 0 ? ground : [shapeOf(roof.corners)],
  });
  if (rooms.none !== null)
    return said(found({ kind: 'none', why: rooms.none }, [shapeOf(roof.corners)]));
  const room = roomUnder(work, rooms.roof, asked.at);
  const hold = room === null ? null : holdOn(rooms.mounting, room.side !== null, asked.ask.hold);
  if (room === null || hold === null) return null;
  const rows = asked.rows.filter((row) => row.on === asked.on);
  const read: Read = { work, asked, rooms, room, roof, hold, rows };
  return said(
    sideOff(read) ??
      standsThere(read) ??
      besideEdge(read) ??
      onWayAcross(read) ??
      beforeSun(read) ??
      betweenRows(read) ??
      inShade(read) ??
      stillOpen(read),
  );
}
