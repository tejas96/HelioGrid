import { equatorBearing } from './compass';
import { type GroundPoint, savedPoint } from './ground';
import { rowsCheckOf } from './panel-faults';
import { holdOn, houseTurnOf, lowOf } from './panel-holds';
import { tiltOf } from './panel-lay';
import type { RowDraft } from './panel-layout';
import { roofMountingOf } from './panel-room';
import { panelSizeOf, type RowGround } from './panel-rows';
import { rowSurfaceOf } from './panel-stand';
import { handRoundOf, rowPulledAt } from './panel-work-hand';
import type { HandDesign } from './panel-work-ready';
import type { PanelKind, PanelRow } from './panels';
import { panelsOf } from './panels-edit';
import { roofSceneOf } from './roof-scene-build';
import { roofsWorked } from './roof-worked';

/**
 * One panel or a block of them where a person taps (`T-M05-004`, S32): as the rows beside it stand, else
 * as the roof holds its panels, and in the free place nearest to the tap. It asks no map and no sun, so
 * it still works where a layout could not be had.
 */

export interface AddAsk {
  readonly on: string;
  readonly at: GroundPoint;
  readonly kind: PanelKind;
  readonly way: PanelRow['way'];
  readonly across: number;
  readonly up: number;
}

/** A line of another row this near pulls it, as one under a hand is. */
const PULL_M = 0.6;
/** How far from the tap a free place is looked for, and in which steps, in metres. */
const ROUND_M = 2;
const STEP_M = 0.2;
const LEVEL_DEG = 1;
const ADDED = 'added';

/** The steps round the tap, the nearest first. */
const STEPS: readonly GroundPoint[] = (() => {
  const most = Math.round(ROUND_M / STEP_M);
  const line = Array.from({ length: 2 * most + 1 }, (_, i) => (i - most) * STEP_M);
  const far = ({ east, north }: GroundPoint) => Math.hypot(east, north);
  return line
    .flatMap((east) => line.map((north) => ({ east, north })))
    .filter((step) => far(step) <= ROUND_M + 1e-9)
    .sort((a, b) => far(a) - far(b));
})();

type Manner = Pick<PanelRow, 'turnDeg' | 'tilt' | 'low' | 'gap' | 'hold'>;

/** How the row nearest to a place stands, of those on the same surface; `null` with none. */
function asBeside(rows: readonly PanelRow[], at: GroundPoint): Manner | null {
  const far = (row: PanelRow) => Math.hypot(row.at.east - at.east, row.at.north - at.north);
  const [near] = [...rows].sort((a, b) => far(a) - far(b));
  if (near === undefined) return null;
  const { turnDeg, tilt, low, gap, hold } = near;
  return { turnDeg, tilt, low, gap, hold };
}

/** How the roof holds a row of its own; `null` where it takes no panel. */
function asRoof(design: HandDesign, on: string, ground: RowGround): Manner | null {
  const { document, panel, place } = design;
  const roof = document.roofs.find(({ id }) => id === on);
  const setup = panelsOf(document).setups.find((each) => each.on === on);
  const sloped = ground.slopeDeg > LEVEL_DEG;
  const hold =
    roof === undefined ? null : holdOn(roofMountingOf(roof), sloped, setup?.hold ?? null);
  if (roof === undefined || hold === null) return null;
  const flatOn = hold === 'flat_on';
  const start = { setBy: 'system' as const };
  return {
    turnDeg: sloped ? ground.downDeg : houseTurnOf(roof.corners, equatorBearing(place.latitude)),
    tilt: { degrees: tiltOf({ flatOn, lie: 'house', facts: panel }), ...start },
    low: { metres: lowOf(hold, panel), ...start },
    gap: { metres: panel.gapM, ...start },
    hold,
  };
}

export function rowAddedNear(design: HandDesign, ask: AddAsk): RowDraft | null {
  const { facts, panel, place } = design;
  const before = panelsOf(design.document);
  const known = before.kinds.some(({ id }) => id === ask.kind.id);
  const document = known
    ? design.document
    : { ...design.document, panels: { ...before, kinds: [...before.kinds, ask.kind] } };
  const index = document.roofs.findIndex(({ id }) => id === ask.on);
  const size = panelSizeOf(ask.kind.spec, ask.way);
  if (index < 0 || size === null) return null;
  const scene = roofSceneOf(document, facts, roofsWorked(document, facts, place.latitude));
  const { ground, side } = rowSurfaceOf(scene, index, ask.at);
  const beside = before.rows.filter(
    (row) => row.on === ask.on && rowSurfaceOf(scene, index, row.at).side === side,
  );
  const manner = asBeside(beside, ask.at) ?? asRoof(design, ask.on, ground);
  if (manner === null) return null;
  const { across, up, way } = ask;
  const row: PanelRow = {
    ...{ ...manner, id: ADDED, on: ask.on, kind: ask.kind.id, form: 'row', across, up, way },
    ...{ out: [], at: savedPoint(ask.at), setBy: 'person' },
  };
  const check = rowsCheckOf({ document, facts, panel, scene }, new Set([ADDED]));
  const fits = (at: GroundPoint) => check([{ ...row, at }]).length === 0;
  const wayM = before.safety.wayM?.metres ?? panel.wayM;
  const groundUnder = () => ground;
  const round = handRoundOf({ document, facts, groundUnder, wayM, beside: new Set() }, row);
  const pulled = round === null ? ask.at : rowPulledAt(round, ask.at, PULL_M).at;
  const steps = STEPS.map(({ east, north }) =>
    savedPoint({ east: ask.at.east + east, north: ask.at.north + north }),
  );
  const at = [pulled, ...steps].find(fits);
  if (at === undefined) return null;
  const { id: _none, ...draft } = row;
  return { ...draft, at };
}
