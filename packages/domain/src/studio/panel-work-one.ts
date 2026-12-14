import { type GroundPoint, ringBox, savedPoint } from './ground';
import { rowsCheckOf } from './panel-faults';
import { tiltOf } from './panel-lay';
import type { RowDraft } from './panel-layout';
import { lowsOn, turnOn } from './panel-offers-ask';
import { liesIn, meetsShape } from './panel-quads';
import { panelSizeOf, type RowLay, rowCorners, rowLayOf } from './panel-rows';
import { sunSidesOn } from './panel-sun-side';
import { walkedBeside } from './panel-way-floor';
import { closesNothing, rowsInPart } from './panel-way-near';
import type { Read } from './panel-work-read';
import type { PanelRow } from './panels';
import { panelsOf } from './panels-edit';

/** *Add one panel* (`T-M05-004`): one alone where no two fit, as near the place pressed as it goes. */

/** How far from the place it is looked for, and in which steps, in metres. */
const ROUND_M = 1.2;
const STEP_M = 0.1;

/** The steps round a place, the nearest first. */
const STEPS: readonly GroundPoint[] = (() => {
  const most = Math.round(ROUND_M / STEP_M);
  const line = Array.from({ length: 2 * most + 1 }, (_, i) => (i - most) * STEP_M);
  return line
    .flatMap((east) => line.map((north) => ({ east, north })))
    .sort((a, b) => Math.hypot(a.east, a.north) - Math.hypot(b.east, b.north));
})();

/** A place that closes a way is not tried again this near it, and no more than so many places are walked. */
const ELSEWHERE_M = 0.3;
const WALKS_MOST = 6;
const ADDED = 'added';

interface Way {
  readonly way: PanelRow['way'];
  readonly lay: RowLay;
  /** What keeps a panel that lies this way off. */
  readonly off: readonly (readonly GroundPoint[])[];
}

/** The panel with every place it is asked of, and the two ways it may lie. */
function alone(read: Read, taken: readonly (readonly GroundPoint[])[]) {
  const { work, asked, rooms, room, hold } = read;
  const { panel } = work.input;
  const { kind, ask } = asked;
  const flatOn = hold === 'flat_on';
  const lie = ask.lie === 'east_west' ? 'house' : ask.lie;
  const row = {
    ...{ on: room.on, kind: kind.id, form: 'row' as const, hold, across: 1, up: 1, out: [] },
    turnDeg: turnOn(work.input, room, lie, flatOn),
    tilt: { degrees: tiltOf({ flatOn, lie, facts: panel }), setBy: 'system' as const },
    low: { metres: Math.min(...lowsOn(work.input, rooms, ask, hold)), setBy: 'system' as const },
    gap: { metres: panel.gapM, setBy: 'system' as const },
    setBy: 'person' as const,
  };
  const sunSides = sunSidesOn(work, room, lie, flatOn);
  const ways = (['upright', 'sideways'] as const).flatMap((way): Way[] => {
    const size = panelSizeOf(kind.spec, way);
    if (size === null) return [];
    const lay = rowLayOf({ ...row, way }, size, room.ground);
    const shaded = sunSides(row.low.metres + lay.riseM).map(({ ring }) => ring);
    return [{ way, lay, off: [...taken, ...shaded] }];
  });
  return { row, ways };
}

/** What the checker says of a row there, and whether it closes off what a person can reach now. */
function asksOf({ work, asked, room, rows }: Read, row: Pick<PanelRow, 'hold' | 'low'>) {
  const { document, facts, panel, scene } = work.input;
  const kinds = [...asked.kinds, asked.kind];
  const near = rowsInPart(rows, kinds, ringBox([asked.at], CHECKED_M));
  const check = rowsCheckOf(
    {
      facts,
      panel,
      scene,
      document: { ...document, panels: { ...panelsOf(document), kinds, rows: near } },
    },
    new Set(),
  );
  const beside = (each: Pick<PanelRow, 'hold' | 'low'>) =>
    walkedBeside(each.hold, each.low.metres, panel);
  const walked = room.side === null && beside(row);
  const stand = { input: work.input, roof: room.roof, rows: rows.filter(beside), kinds };
  return {
    fits: (draft: RowDraft) => check([{ ...draft, id: ADDED }]).length === 0,
    opens: walked ? closesNothing(stand) : () => true,
  };
}
/** The rows this near the place may meet a panel put there. */
const CHECKED_M = 5;

/** A place that closed a way off, and how the panel lay there. */
interface Closed {
  readonly way: PanelRow['way'];
  readonly at: GroundPoint;
}

const triedNear = (closed: readonly Closed[], way: PanelRow['way'], at: GroundPoint): boolean =>
  closed.some(
    (each) =>
      each.way === way &&
      Math.hypot(each.at.east - at.east, each.at.north - at.north) < ELSEWHERE_M,
  );

/** One panel near the place; `walk`: it fits there alone in a way a person needs. `null`: not one fits. */
export function oneAlone(
  read: Read,
  taken: readonly (readonly GroundPoint[])[],
): RowDraft | 'walk' | null {
  const { room, asked } = read;
  const { row, ways } = alone(read, taken);
  const { fits, opens } = asksOf(read, row);
  const closed: Closed[] = [];
  /** The panel's corners there; `null` where it does not fit, or was tried beside. */
  const placed = ({ way, lay, off }: Way, at: GroundPoint) => {
    const corners = rowCorners({ at }, lay);
    const free = liesIn(corners, room.usable) && !off.some((ring) => meetsShape(corners, ring));
    return free && !triedNear(closed, way, at) && fits({ ...row, way, at }) ? corners : null;
  };
  for (const { east, north } of STEPS) {
    const at = savedPoint({ east: asked.at.east + east, north: asked.at.north + north });
    for (const each of ways) {
      const corners = placed(each, at);
      if (corners === null) continue;
      if (opens(corners)) return { ...row, way: each.way, at };
      closed.push({ way: each.way, at });
      if (closed.length >= WALKS_MOST) return 'walk';
    }
  }
  return closed.length > 0 ? 'walk' : null;
}
