import type { Coordinate } from '../format/areas';
import { equatorBearing } from './compass';
import type { GroundPoint } from './ground';
import type { PlaneShare } from './panel-energy';
import { fillFrame } from './panel-fill-ground';
import { holdOn, houseTurnOf, lowOf } from './panel-holds';
import { crossWaysOf, roomLaid } from './panel-lay';
import type { KnownHold, PanelLie, PickedPanel, RoofOffer, RowDraft } from './panel-layout';
import { type OrderRow, panelsInOrder, worthAfterOf } from './panel-pick';
import { insideRings } from './panel-quads';
import { type PanelRoom, panelRoomsOf, type RoofRooms } from './panel-room';
import type { RoomBlock, RoomInput } from './panel-room-blocks';
import { filledCells, panelCorners, panelSizeOf, rowLayOf } from './panel-rows';
import { rowsWithout } from './panel-rows-cut';
import { sidesOf } from './panel-sides';
import { roundRows } from './panel-stays';
import { planeShareBySun, type RowStanding, type RowSun, rowSunsOf } from './panel-sun';
import { type PanelSunMap, panelSunMapOf } from './panel-sun-map';
import { tightOf } from './panel-tight';
import { panelWayOf, walkedBeside } from './panel-way';
import { openEdgeOn, wallUncheckedOn } from './panel-way-edges';
import { type WinterGap, winterGapOf } from './panel-winter-gap';
import type { PanelHold, PanelKind, PanelRow } from './panels';
import type { SunBlockers } from './site-sun-blockers';
import { type SunSample, yearSunSamples } from './site-sunlight';

/**
 * A whole layout offered (`T-M05-004`): every roof that takes panels filled by its own rules, the way
 * to each panel opened, the sun of each panel read, and the order in which they come, so a person sees
 * one finished layout and one yes.
 */

/** How one roof is asked to be laid; what is absent follows the roof's own start. */
export interface RoofAsk {
  readonly on: string;
  readonly hold: PanelHold | null;
  readonly lie: PanelLie;
  readonly way?: PanelRow['way'];
  readonly shady?: boolean;
  readonly closer?: boolean;
  /** Rows may stand over the things people reach from below. */
  readonly over?: boolean;
  /** Every row's low edge, where it is lifted to another roof's level. */
  readonly lowM?: number;
  /** A point inside each side that is off. */
  readonly sidesOff?: readonly GroundPoint[];
  /** Rows of this roof that stay: the layout goes round them. */
  readonly stays?: readonly PanelRow[];
}

export interface OfferInput extends RoomInput {
  readonly place: Coordinate;
  readonly year: number;
  /** The site's one shade model; `null` where nothing casts. */
  readonly blockers: SunBlockers | null;
  /** By roof: from the picture's place to the shade model's, and how much higher it stands there. */
  readonly stepOf: (roof: number) => RowStanding['step'];
  /** What a plane makes of the best one; `null` until the energy source has answered. */
  readonly planeShare: PlaneShare | null;
}

/** What is worked out once for a design and read by every layout of it. */
export interface OfferWork {
  readonly input: OfferInput;
  readonly roofs: readonly RoofRooms[];
  readonly samples: readonly SunSample[];
  readonly winterGap: WinterGap;
  readonly planeShare: PlaneShare;
  readonly sunMaps: Map<string, PanelSunMap>;
}

export function offerWorkOf(input: OfferInput): OfferWork {
  const samples = yearSunSamples(input.place, input.year);
  const skyShare = input.blockers?.sky.share ?? 0;
  return {
    input,
    roofs: panelRoomsOf(input),
    samples,
    winterGap: winterGapOf(input.place, input.panel, input.year),
    planeShare: input.planeShare ?? planeShareBySun(samples, skyShare, input.place.latitude),
    sunMaps: new Map(),
  };
}

export interface PanelOffer {
  readonly rows: readonly (OrderRow & { readonly standing: RowStanding })[];
  readonly order: readonly PickedPanel[];
  /** What the first 0, 1, 2… panels make together, as panels in full sun on the best plane. */
  readonly worthAfter: readonly number[];
  readonly roofs: readonly RoofOffer[];
}

/** How far over a low edge the sun is read before any row stands: about a panel's middle. */
const EYE_OVER_LOW_M = 0.3;
/** The way is opened by taking panels out this many times at most; fewer on a wide roof. */
const WAY_TRIES = 20;
const WAY_TRIES_WIDE = 3;
/** A roof with more panels than this is a wide one to walk. */
const WIDE_PANELS = 400;
const LEAST_PANELS = 2;

function sunMapOf(work: OfferWork, room: PanelRoom, lowM: number): PanelSunMap {
  const key = `${room.roof}:${room.side ?? '-'}:${lowM.toFixed(2)}`;
  const known = work.sunMaps.get(key);
  if (known !== undefined) return known;
  const step = work.input.stepOf(room.roof);
  const map = panelSunMapOf(work.input.blockers, room, step, lowM + EYE_OVER_LOW_M, work.samples);
  work.sunMaps.set(key, map);
  return map;
}

/** The heights a roof's low edges may stand at. */
function lowsOn(work: OfferWork, rooms: RoofRooms, ask: RoofAsk, hold: KnownHold): number[] {
  const { panel } = work.input;
  const own = ask.lowM ?? lowOf(hold, panel);
  if (hold !== 'walk_under' && ask.over !== true) return [own];
  // A lid needs its clear height under the panels; past the highest frame a tank stays uncovered.
  const over = rooms.rooms
    .flatMap((room) => room.blocks.flatMap((block) => block.overM ?? []))
    .filter((metres) => metres <= panel.walkUnderMaxM + 1e-9);
  const lifted = over.length === 0 ? [] : [Math.max(own, ...over)];
  return [...new Set([own, ...lifted].map((metres) => Math.ceil(metres * 100 - 1e-6) / 100))];
}

/** The way a roof's rows look. */
function turnOn(work: OfferWork, room: PanelRoom, lie: PanelLie, flat: boolean): number {
  if (room.side !== null) return room.ground.downDeg;
  const equator = equatorBearing(work.input.place.latitude);
  if (lie === 'sun' && !flat) return equator;
  const roof = work.input.document.roofs[room.roof];
  const house = houseTurnOf(roof?.corners ?? [], equator);
  return lie === 'east_west' && !flat ? (house + 270) % 360 : house;
}

/** One room laid, its rows standing. */
function laidIn(work: OfferWork, rooms: RoofRooms, room: PanelRoom, ask: RoofAsk, kind: PanelKind) {
  const { panel, document } = work.input;
  const hold = holdOn(rooms.mounting, room.side !== null, ask.hold);
  if (hold === null) return [];
  const flatOn = hold === 'flat_on';
  const turnDeg = turnOn(work, room, ask.lie, flatOn);
  const wayM = document.panels?.safety.wayM?.metres ?? panel.wayM;
  const lows = lowsOn(work, rooms, ask, hold);
  const open = room.side === null && openEdgeOn(work.input, room.roof);
  const more: readonly RoomBlock[] =
    hold === 'walk_under'
      ? []
      : crossWaysOf(room, fillFrame(turnDeg), wayM, {
          alongM: panel.crossWayM.along,
          upM: room.side === null ? null : panel.crossWayM.up,
          least: open ? 1 : 0,
        });
  return roomLaid({
    ...{ room, kind, hold, lie: ask.lie, flatOn, turnDeg, lows, facts: panel, wayM },
    ...(ask.way === undefined ? {} : { way: ask.way }),
    winterGap: work.winterGap,
    more: [...more, ...roundRows(ask.stays ?? [], document.panels?.kinds ?? [kind], wayM)],
    sun: sunMapOf(work, room, Math.min(...lows)),
    shady: ask.shady === true,
    closer: ask.closer === true,
  }).map((row) => standingOf(work, room, row, kind));
}

function standingOf(work: OfferWork, room: PanelRoom, row: RowDraft, kind: PanelKind): RowStanding {
  const size = panelSizeOf(kind.spec, row.way) ?? { alongM: 1, upM: 1 };
  return {
    row,
    lay: rowLayOf(row, size, room.ground),
    ground: room.ground,
    deck: room.deck,
    step: work.input.stepOf(room.roof),
  };
}

/** The sides a person turned off, as the maths asks of each; `null`: nobody chose, so the sun does. */
const offBy = (ask: RoofAsk): ((room: PanelRoom) => boolean) | null => {
  const { sidesOff } = ask;
  if (sidesOff === undefined) return null;
  return (room) => sidesOff.some((at) => insideRings(at, [...room.usable]));
};

/** Every room of a roof laid, and which of its sides are on. */
function roomsLaid(work: OfferWork, rooms: RoofRooms, ask: RoofAsk, kind: PanelKind) {
  const laid = rooms.rooms.map((room) => ({ room, rows: laidIn(work, rooms, room, ask, kind) }));
  const sloped = laid.filter(({ room }) => room.side !== null);
  const sides = sidesOf(
    sloped.map(({ room, rows }) => ({
      room,
      fits: rows.reduce((sum, { row }) => sum + filledCells(row).length, 0),
    })),
    work.planeShare,
    work.input.panel.sideLimitPercent,
    offBy(ask),
  );
  const off = new Set(sides.filter((side) => side.off).map((side) => side.side));
  return {
    sides,
    standing: laid.flatMap(({ room, rows }) =>
      room.side !== null && off.has(room.side) ? [] : rows,
    ),
  };
}

/** Why a roof that could hold panels has none: the last thing asked is whether only shade is in the way. */
function emptyOf(work: OfferWork, rooms: RoofRooms, ask: RoofAsk, kind: PanelKind) {
  const size = panelSizeOf(kind.spec, 'upright');
  const at = work.input.document.roofs[rooms.roof];
  if (size === null || at === undefined) return null;
  const tight = tightOf(at, work.input.facts, rooms.rooms, size);
  if (tight.why === 'edge' || ask.shady === true) return tight;
  const { sides, standing } = roomsLaid(work, rooms, { ...ask, shady: true }, kind);
  const fits = standing.length > 0 || sides.some((side) => side.fits > 0);
  return fits ? { ...tight, why: 'shade' as const } : tight;
}

/** One roof laid, and the way on it opened. */
function roofLaid(work: OfferWork, rooms: RoofRooms, ask: RoofAsk, kind: PanelKind) {
  const hold = holdOn(
    rooms.mounting,
    rooms.rooms.some((room) => room.side !== null),
    ask.hold,
  );
  const { sides, standing: laid } = roomsLaid(work, rooms, ask, kind);
  const flat = rooms.rooms.some((room) => room.side === null);
  const empty = rooms.none === null && sides.every((side) => side.fits === 0) && laid.length === 0;
  const none: RoofOffer = {
    ...{ on: rooms.on, none: rooms.none, hold, sides, noWayUp: false, openEdge: false, shut: 0 },
    tight: empty ? emptyOf(work, rooms, ask, kind) : null,
    wallUnchecked: flat && laid.length > 0 && wallUncheckedOn(work.input, rooms.roof),
  };
  const walked = laid.filter(({ row }) => walkedBeside(row.hold, row.low.metres, work.input.panel));
  if (!flat || walked.length === 0) return { standing: laid, roof: none };
  const wayM = work.input.document.panels?.safety.wayM?.metres ?? work.input.panel.wayM;
  const cells = walked.flatMap((each) =>
    filledCells(each.row).map((cell) => ({
      each,
      cell,
      quad: panelCorners(each.row, each.lay, cell),
    })),
  );
  const way = panelWayOf(
    { ...work.input, roof: rooms.roof, panels: cells.map(({ quad }) => quad), wayM },
    cells.length > WIDE_PANELS ? WAY_TRIES_WIDE : WAY_TRIES,
  );
  const gone = new Map<RowStanding, Set<number>>();
  for (const i of way.taken) {
    const { each, cell } = cells[i] as (typeof cells)[number];
    gone.set(each, (gone.get(each) ?? new Set()).add(cell));
  }
  const standing = laid.flatMap((each) => {
    const taken = gone.get(each);
    if (taken === undefined) return [each];
    return rowsWithout(each.row, each.lay, taken, LEAST_PANELS).map((row) => {
      const size = panelSizeOf(kind.spec, row.way) ?? each.lay.size;
      return { ...each, row, lay: rowLayOf(row, size, each.ground) };
    });
  });
  const roof = {
    ...none,
    noWayUp: way.noWayUp,
    openEdge: openEdgeOn(work.input, rooms.roof),
    shut: way.shut.length,
  };
  return { standing, roof };
}

/** The layout of the roofs asked for, whole: every panel that fits, and the order they come in. */
export function panelOfferOf(
  work: OfferWork,
  kind: PanelKind,
  asks: readonly RoofAsk[],
): PanelOffer {
  const laid = asks.flatMap((ask) => {
    const rooms = work.roofs.find((each) => each.on === ask.on);
    return rooms === undefined ? [] : [roofLaid(work, rooms, ask, kind)];
  });
  const standing = laid.flatMap((each) => each.standing);
  const suns = rowSunsOf(standing, work.input.blockers, work.samples, work.planeShare);
  const rows = standing.map((each, i) => ({
    ...{ row: each.row, lay: each.lay, standing: each },
    sun: suns[i] as RowSun,
  }));
  const order = panelsInOrder(rows);
  return {
    rows,
    order,
    worthAfter: worthAfterOf(rows, order),
    roofs: laid.map((each) => each.roof),
  };
}
