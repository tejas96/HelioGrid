import type { PanelMarketFacts } from '../format/panel-facts';
import type { Roof } from './document';
import { type GroundPoint, ringBox } from './ground';
import { objectsOf } from './objects-edit';
import type { Quad } from './panel-quads';
import type { RoomInput } from './panel-room-blocks';

import { standsUnderRow, thingRing } from './panel-room-blocks';
import { filledCells, panelCorners, panelSizeOf, rowLayOf } from './panel-rows';
import { edgeLinesOf, waysOnto } from './panel-way-edges';
import {
  eachNear,
  openAt,
  panelOn,
  panelsOnWay,
  squareAt,
  type WayGrid,
  walkedFrom,
  wayGrid,
  widestOf,
} from './panel-way-grid';
import type { PanelKind, PanelRow } from './panels';
import { roofKindOf, standsOn } from './roof-kind';
import { objectKindOf } from './site-objects';

/**
 * Can a person walk to every panel (`T-M05-004`)? One joined way leads from where people come up —
 * the stairs, a roof hatch, the place a person set — between the rows to each panel, and to each tank
 * and AC unit. An edge with no wall that stops a fall is never a way.
 */

export interface WayAsk extends RoomInput {
  readonly roof: number;
  /** The panels on the roof a person walks beside, from above. */
  readonly panels: readonly Quad[];
  /** The places in `panels` that no way may take: a row a person locked. */
  readonly stays?: ReadonlySet<number>;
  /** The way's least width past a thing people serve. */
  readonly wayM: number;
}

export interface WayRead {
  /** Nothing says how people come up: the widest open floor was read in its place. */
  readonly noWayUp: boolean;
  /** The panels nobody can reach, by their place in `panels`. */
  readonly shut: readonly number[];
  /** The things nobody can reach, by id. */
  readonly shutThings: readonly string[];
  /** The squares a person gets to, for the picture of the way. */
  readonly walked: { readonly grid: WayGrid; readonly seen: Uint8Array };
}

/** A person at a panel's side stands this near it, their middle counted. */
const REACH_M = 0.45;

/** What stands on the floor: the things, at their own size, and the roofs with walls on this one. */
function solidsOn(input: RoomInput, index: number): readonly Quad[] {
  const { document } = input;
  const roof = document.roofs[index] as Roof;
  const things = objectsOf(document)
    .filter((object) => object.on === roof.id)
    .map((object) => thingRing(object, 0));
  const rooms = document.roofs
    .filter((other) => standsOn(document, other) === index && roofKindOf(other) !== 'open_shed')
    .map((other) => other.corners);
  const holes = document.roofs
    .filter((other) => roofKindOf(other) === 'hole' && other.partOf === roof.id)
    .map((other) => other.corners);
  return [...things, ...rooms, ...holes];
}

/** The floor with everything but the panels on it, for a person `wideM` wide. */
function floorOf(input: RoomInput, index: number, wideM: number) {
  const roof = input.document.roofs[index] as Roof;
  const grid = wayGrid(ringBox(roof.corners));
  // A way just wide enough lies between the squares' middles: half a square is given back.
  const halfM = (wideM - grid.stepM) / 2;
  grid.shut.fill(1);
  eachNear(grid, roof.corners, 0, (i) => {
    grid.shut[i] = 0;
  });
  for (const line of edgeLinesOf(input, index)) {
    eachNear(grid, [line.from, line.to], line.keepM + halfM, (i) => {
      grid.shut[i] = 1;
    });
  }
  for (const solid of solidsOn(input, index)) {
    eachNear(grid, solid, halfM, (i) => {
      grid.shut[i] = 1;
    });
  }
  return { grid, halfM };
}

/** The open squares nearest each place people come up: beside a hatch, never on it. */
function startsOf(grid: WayGrid, places: readonly GroundPoint[]): number[] {
  const all = () => true;
  return places.flatMap((place) => {
    let best = -1;
    let far = START_REACH_M;
    for (let i = 0; i < grid.shut.length; i++) {
      if (grid.shut[i] === 1) continue;
      const at = squareAt(grid, i);
      const away = Math.hypot(at.east - place.east, at.north - place.north);
      if (away < far && openAt(grid, i, all)) {
        far = away;
        best = i;
      }
    }
    return best < 0 ? [] : [best];
  });
}
/** A way up opens onto floor no farther than this from it. */
const START_REACH_M = 4;

/** The squares a person stands on to reach something. */
function squaresAt(grid: WayGrid, ring: Quad, reachM: number): number[] {
  const found: number[] = [];
  eachNear(grid, ring, reachM, (i) => {
    if (grid.shut[i] === 0) found.push(i);
  });
  return found;
}

/** One walk of the roof: for a person, or wide enough to serve what stands there. */
interface Walk {
  readonly grid: WayGrid;
  readonly starts: readonly number[];
  readonly stays: (panel: number) => boolean;
  readonly goals: readonly (readonly number[])[];
}

/** What is left standing after the fewest panels came out to open a way to every goal it can. */
function opened(walk: Walk, gone: Set<number>, triesMost: number) {
  const stands = (panel: number) => !gone.has(panel);
  let seen = walkedFrom(walk.grid, walk.starts, stands);
  const shutNow = () =>
    walk.goals.flatMap((goal, i) => (goal.some((square) => seen[square] === 1) ? [] : [i]));
  // One closed panel after another. Where no way opens to one — it lies behind rows that stay — the rest
  // are looked for together, the cheapest first, so it hides no other.
  let together = false;
  for (let tries = 0; tries < triesMost; ) {
    const shut = shutNow().filter(stands);
    if (shut.length === 0) break;
    const squares = (together ? shut : shut.slice(0, 1)).flatMap((goal) => walk.goals[goal] ?? []);
    const way = panelsOnWay(walk.grid, seen, new Set(squares), stands, walk.stays);
    if (way === null || way.length === 0) {
      if (together) break;
      together = true;
      continue;
    }
    tries += 1;
    for (const panel of way) gone.add(panel);
    seen = walkedFrom(walk.grid, walk.starts, stands);
  }
  return { seen, shut: shutNow() };
}

/** The things on the roof people come to serve. */
const servedOn = (input: RoomInput, roof: Roof) =>
  objectsOf(input.document).filter(
    (object) => object.on === roof.id && standsUnderRow(objectKindOf(object.kind)),
  );

/**
 * The way on one flat roof, the panels in it taken out where `triesMost` is over 0: the fewest that
 * open it, one closed place after another. What is still shut then is said, never hidden.
 */
export function panelWayOf(ask: WayAsk, triesMost: number): WayRead & { readonly taken: number[] } {
  const roof = ask.document.roofs[ask.roof] as Roof;
  const places = waysOnto(ask, ask.roof);
  const gone = new Set<number>();
  const walkOf = (wideM: number, goals: (grid: WayGrid) => Walk['goals']): Walk => {
    const { grid, halfM } = floorOf(ask, ask.roof, wideM);
    ask.panels.forEach((quad, i) => {
      panelOn(grid, i, quad, halfM);
    });
    const stands = (panel: number) => !gone.has(panel);
    const asked = startsOf(grid, places);
    const starts = asked.length > 0 ? asked : widestOf(grid, stands);
    const stays = (panel: number) => ask.stays?.has(panel) === true;
    return { grid, starts, stays, goals: goals(grid) };
  };
  const served = servedOn(ask, roof);
  const toThings = walkOf(ask.wayM, (grid) =>
    served.map((object) => squaresAt(grid, thingRing(object, 0), ask.wayM / 2 + THING_REACH_M)),
  );
  const things = openedToThings(toThings, gone, triesMost);
  const toPanels = walkOf(ask.panel.personM, (grid) =>
    ask.panels.map((quad) => squaresAt(grid, quad, REACH_M)),
  );
  const panels = opened(toPanels, gone, triesMost);
  return {
    noWayUp: places.length === 0,
    shut: panels.shut.filter((i) => !gone.has(i)),
    shutThings: things.map((i) => (served[i] as (typeof served)[number]).id),
    walked: { grid: toPanels.grid, seen: panels.seen },
    taken: [...gone],
  };
}
/** A person serves a thing from this near its side, past their own half width. */
const THING_REACH_M = 0.35;

/** The things still shut once the way to each is opened where it can be. */
function openedToThings(walk: Walk, gone: Set<number>, triesMost: number): readonly number[] {
  const stands = (panel: number) => !gone.has(panel);
  let seen = walkedFrom(walk.grid, walk.starts, stands);
  const shut: number[] = [];
  walk.goals.forEach((goal, i) => {
    if (goal.some((square) => seen[square] === 1)) return;
    const way =
      triesMost > 0 ? panelsOnWay(walk.grid, seen, new Set(goal), stands, walk.stays) : null;
    if (way === null) {
      shut.push(i);
      return;
    }
    for (const panel of way) gone.add(panel);
    seen = walkedFrom(walk.grid, walk.starts, stands);
  });
  return shut;
}

/** Whether a panel can be walked up to at all: not one a raised row or a frame holds over a head. */
export const walkedBeside = (hold: string, lowM: number, facts: PanelMarketFacts): boolean =>
  hold !== 'walk_under' && lowM < facts.walkUnderM - WALKED_UNDER_M;
/** A row this much lower than a frame people walk under is still walked beside. */
const WALKED_UNDER_M = 0.6;

/** The panels of some rows of a flat roof, each from above. */
export function cellsWalked(
  rows: readonly PanelRow[],
  kinds: readonly PanelKind[],
): readonly { readonly row: string; readonly cell: number; readonly quad: Quad }[] {
  return rows.flatMap((row) => {
    const spec = kinds.find((kind) => kind.id === row.kind)?.spec;
    const size = spec === undefined ? null : panelSizeOf(spec, row.way);
    if (size === null) return [];
    const lay = rowLayOf(row, size);
    return filledCells(row).map((cell) => ({
      row: row.id,
      cell,
      quad: panelCorners(row, lay, cell),
    }));
  });
}
