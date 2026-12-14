import { equatorBearing } from './compass';
import type { GroundPoint } from './ground';
import {
  ROW_ACROSS_MAX,
  type RowEnd,
  rowCopied,
  rowEndPulled,
  rowMovedTo,
  rowTurnedTo,
} from './panel-row-edit';
import { panelSizeOf, rowLayOf } from './panel-rows';
import { type HandSegment, rowPulledAt } from './panel-work-hand';
import type { HandReady } from './panel-work-ready';
import type { PanelRow } from './panels';
import { lowOver } from './panels-cut';
import { panelsOf } from './panels-edit';
import type { RowStop } from './row-hand';

/**
 * What a hand does to a row (`T-M05-004`, S23 to S27), each kept to where the row fits: it goes as far
 * as it may, and says what stopped it. Nothing here changes the design; the release does.
 */

/** A row after a move of the hand: how it stands now, the lines that pulled it, what stopped it. */
export interface RowHeld {
  readonly row: PanelRow;
  readonly lines: readonly HandSegment[];
  readonly stop: RowStop | null;
}

const NO_LINES: readonly HandSegment[] = [];
/** A row this near the place asked for has got there. */
const THERE_M = 0.02;

const dot = (a: GroundPoint, b: GroundPoint) => a.east * b.east + a.north * b.north;

/**
 * The row dragged with its middle to `to`, from where it stands now: pulled to a line near it, else
 * there, else along what stops it.
 */
export function rowSlid(
  ready: HandReady,
  from: PanelRow,
  to: GroundPoint,
  reachM: number,
): RowHeld {
  const { round, stops } = ready;
  const pulled = rowPulledAt(round, to, reachM);
  const there = rowMovedTo(from, pulled.at);
  const stop = stops(there);
  if (stop === null) return { row: there, lines: pulled.lines, stop: null };
  const step = { east: to.east - from.at.east, north: to.north - from.at.north };
  const onAxis = (axis: GroundPoint): GroundPoint => {
    const by = dot(step, axis);
    return { east: from.at.east + axis.east * by, north: from.at.north + axis.north * by };
  };
  const { along, back } = round.axes;
  const ways = [to, onAxis(along), onAxis(back)]
    .map((at) => rowMovedTo(from, at))
    .filter((row) => stops(row) === null);
  const far = (row: PanelRow) => Math.hypot(row.at.east - to.east, row.at.north - to.north);
  const best = ways.sort((a, b) => far(a) - far(b))[0] ?? from;
  return { row: best, lines: NO_LINES, stop: far(best) <= THERE_M ? null : stop };
}

/** A turn this near one of the roof's own ways, or of the sun's, is pulled to it. */
const TURN_PULL_DEG = 3;
const QUARTER = 90;
const FULL_TURN = 360;
const turnsApart = (a: number, b: number) => {
  const off = Math.abs((((a - b) % FULL_TURN) + FULL_TURN) % FULL_TURN);
  return Math.min(off, FULL_TURN - off);
};

/** The ways a row is pulled to as it turns: along each side of its roof, and to the equator. */
function waysOfRoof({ design, row }: HandReady): readonly number[] {
  const roof = design.document.roofs.find(({ id }) => id === row.on);
  const corners = roof?.corners ?? [];
  const sides = corners.flatMap((from, i) => {
    const to = corners[(i + 1) % corners.length] as GroundPoint;
    const bearing = (Math.atan2(to.east - from.east, to.north - from.north) * 180) / Math.PI;
    return [0, 1, 2, 3].map((quarter) => (bearing + quarter * QUARTER + FULL_TURN) % FULL_TURN);
  });
  return [equatorBearing(design.place.latitude), ...sides];
}

/** The row turned on its middle: in whole degrees, pulled to its roof's ways and to the sun's. */
export function rowTurning(ready: HandReady, from: PanelRow, turnDeg: number): RowHeld {
  const near = waysOfRoof(ready)
    .filter((way) => turnsApart(way, turnDeg) <= TURN_PULL_DEG)
    .sort((a, b) => turnsApart(a, turnDeg) - turnsApart(b, turnDeg))[0];
  const there = rowTurnedTo(from, near ?? Math.round(turnDeg));
  const stop = ready.stops(there);
  return stop === null
    ? { row: there, lines: NO_LINES, stop: null }
    : { row: from, lines: NO_LINES, stop };
}

/** The row with as many of the columns asked for at an end as fit there. */
export function rowPulling(ready: HandReady, end: RowEnd, by: number): RowHeld {
  const { row, lay, stops } = ready;
  const step = Math.sign(by);
  let stop: RowStop | null = null;
  for (let more = Math.trunc(by); more !== 0; more -= step) {
    const there = rowEndPulled(row, lay, end, more);
    const why = stops(there);
    if (why === null) return { row: there, lines: NO_LINES, stop };
    stop ??= why;
  }
  return { row, lines: NO_LINES, stop };
}

/** The row a quarter turn round; on a sloped side, its panels the other way up. */
export function rowQuartered(ready: HandReady): RowHeld {
  const { row, sloped, stops } = ready;
  if (!sloped) {
    const there = rowTurnedTo(row, row.turnDeg + QUARTER);
    const stop = stops(there);
    return { row: stop === null ? there : row, lines: NO_LINES, stop };
  }
  const way = row.way === 'upright' ? 'sideways' : 'upright';
  return rowAsLongAsFits(ready, { ...row, way, setBy: 'person' });
}

/** A row as it is asked for, its ends drawn in until it fits; as it was where not even one column does. */
function rowAsLongAsFits(ready: HandReady, wanted: PanelRow): RowHeld {
  const { design, row, ground, stops } = ready;
  const spec = panelsOf(design.document).kinds.find(({ id }) => id === wanted.kind)?.spec;
  const size = spec === undefined ? null : panelSizeOf(spec, wanted.way);
  if (size === null) return { row, lines: NO_LINES, stop: { why: 'no_room', with: null } };
  const lay = rowLayOf(wanted, size, ground);
  let stop: RowStop | null = null;
  for (let less = 0; less < wanted.across; less++) {
    const [last, first] = [
      rowEndPulled(wanted, lay, 'last', -less),
      rowEndPulled(wanted, lay, 'first', -less),
    ];
    // Round its own middle, else with one of its ends where it was.
    for (const there of [{ ...last, at: wanted.at }, last, first]) {
      const why = stops(there);
      if (why === null) return { row: there, lines: NO_LINES, stop };
      stop ??= why;
    }
  }
  return { row, lines: NO_LINES, stop };
}

/** The row with another panel, which the design already names; as long as it fits. */
export const rowWithKind = (ready: HandReady, kind: string): RowHeld =>
  rowAsLongAsFits(ready, { ...ready.row, kind, setBy: 'person' });

/** How far a copy looks for a free place, in rows. */
const COPY_STEPS = 24;

/** The row again in the nearest free place: behind it, in front of it, then beside it; `null` with none. */
export function rowCopyFree(ready: HandReady, newId: string): PanelRow | null {
  const { row, lay, gapM, stops } = ready;
  const deep = lay.deepM + gapM;
  const wide = lay.wideM + row.gap.metres;
  for (let step = 1; step <= COPY_STEPS; step++) {
    const places = [
      rowCopied(row, lay, newId, step * deep),
      rowCopied(row, lay, newId, -step * deep),
      rowCopied(row, lay, newId, step * wide, true),
      rowCopied(row, lay, newId, -step * wide, true),
    ];
    // The row itself stands too: a copy never lies on it, so its own ground is asked about apart.
    const free = places.find((copy) => stops({ ...copy, id: row.id }) === null);
    if (free !== undefined) return free;
  }
  return null;
}

/** A raised row is pulled to a line this near, as one under a finger is. */
const RAISE_REACH_M = 0.4;
/** Less far on than this, raising it has gained nothing. */
const RAISE_GAINS_M = 0.1;

/**
 * *Raise the row*: from where it stopped on towards the place it was asked to stand, high enough to go
 * over the thing that stopped it; `null` where it may not, or where that brings it no further.
 */
export function rowRaisedAt(
  ready: HandReady,
  from: PanelRow,
  to: GroundPoint,
  thing: string,
): PanelRow | null {
  const lowM = lowOver(ready.design.document, thing, ready.design.panel);
  if (lowM === null || lowM <= from.low.metres) return null;
  const lifted: PanelRow = {
    ...from,
    low: { metres: lowM, setBy: 'person' },
    setBy: 'person',
  };
  const { row } = rowSlid(ready, lifted, to, RAISE_REACH_M);
  const far = (at: GroundPoint) => Math.hypot(at.east - to.east, at.north - to.north);
  const gains = far(from.at) - far(row.at) > RAISE_GAINS_M;
  return gains && ready.stops(row) === null ? row : null;
}

/** Whether one more column fits at an end. */
export const rowEndFits = ({ row, lay, stops }: HandReady, end: RowEnd): boolean =>
  row.across < ROW_ACROSS_MAX && stops(rowEndPulled(row, lay, end, 1)) === null;
