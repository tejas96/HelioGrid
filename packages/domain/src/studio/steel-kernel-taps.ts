import { STEEL_SPAN_M } from '../format/steel-ranges';
import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { rowSurfaceOf } from './panel-stand';
import { upOn } from './roof-cuts';
import type { SetMetres } from './roof-parts';
import type { RoofScene } from './roof-scene';
import type { SteelFloor } from './steel';
import { type FloorSaid, steelFloorsSaid } from './steel-answers';
import { floorOn } from './steel-card';
import type { V3 } from './steel-maker';
import type { P2 } from './steel-maker-input';
import { alongOf, type SideMeasure, sideMeasureOf, upOf } from './steel-maker-roof-site';
import { type SteelTap, steelTapWaits } from './steel-taps';
import { STEEL_RIB_M } from './steel-values';

/**
 * What a tap on the roof writes of its floor (`T-M05-005`, `R09`, `R12`, `R13`, `R15`, `E32`): read in
 * the side's own measure, the one the steel maker lays rails by, so a purlin tapped is the purlin it
 * lays. Each tap that writes is one change, one Undo; the first of a line of two writes nothing.
 */

/** The spacings a tap keeps where a person has said none: purlins and beams apart. */
export interface SteelTapStarts {
  readonly purlinsM: number;
  readonly beamsM: number;
}

const CM = 100;
const MM = 1_000;
const HALF_TURN = 180;
const FULL_TURN = 360;
const round = (metres: number, per: number) => Math.round(metres * per) / per;
const person = (metres: number): SetMetres => ({ metres, setBy: 'person' });
const system = (metres: number): SetMetres => ({ metres, setBy: 'system' });

/** The side of a roof a point lies on, in the maker's measure, and the point on its surface. */
function sideAt(
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  document: StudioDocument,
  roof: number,
  at: GroundPoint,
): { readonly side: SideMeasure; readonly p: V3 } {
  const surface = rowSurfaceOf(scene, roof, at);
  const face =
    surface.side === null
      ? null
      : (scene.faces.filter((one) => one.roof === roof)[surface.side] ?? null);
  const ring = (document.roofs[roof]?.corners ?? []).map((c): P2 => [c.east, c.north]);
  return { side: sideMeasureOf(face, ring), p: [at.east, at.north, upOn(surface.deck, at)] };
}

/** A compass way, clockwise from north, in degrees from 0 to 360. */
const wayOf = (east: number, north: number) =>
  ((Math.atan2(east, north) * HALF_TURN) / Math.PI + FULL_TURN) % FULL_TURN;

/**
 * The beams' run where two beams were tapped: along the roof's edge most nearly square to the line
 * between the taps, since a house's beams run with its walls; their spacing is that line measured
 * square to the run. `null` where the taps are less than the shortest span apart: one beam twice.
 */
function beamsRun(corners: readonly GroundPoint[], a: GroundPoint, b: GroundPoint) {
  const [de, dn] = [b.east - a.east, b.north - a.north];
  const long = Math.hypot(de, dn);
  if (long < STEEL_SPAN_M.min) return null;
  let run: P2 = [-dn / long, de / long];
  let crossing = Number.POSITIVE_INFINITY;
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length] as GroundPoint;
    const edge = Math.hypot(to.east - from.east, to.north - from.north);
    if (edge === 0) return;
    const u: P2 = [(to.east - from.east) / edge, (to.north - from.north) / edge];
    const dot = Math.abs((u[0] * de + u[1] * dn) / long);
    if (dot < crossing) [run, crossing] = [u, dot];
  });
  const every = Math.abs(-run[1] * de + run[0] * dn);
  if (every < STEEL_SPAN_M.min || every > STEEL_SPAN_M.max) return null;
  return { every: round(every, CM), deg: round(wayOf(run[0], run[1]), 1) };
}

/** What the beams' taps say: the first beam where it lies, then their run and spacing from two. */
function beamsSaid(
  floor: SteelFloor | undefined,
  corners: readonly GroundPoint[],
  taps: readonly GroundPoint[],
  starts: SteelTapStarts,
): FloorSaid | null {
  const b = taps.at(-1) as GroundPoint;
  if (taps.length % 2 === 1) {
    // One beam: it is the first; the spacing and the run stay as said, else the start and the first edge.
    const [from, to] = corners;
    const deg =
      floor?.beams?.deg ??
      (from === undefined || to === undefined
        ? 0
        : round(wayOf(to.east - from.east, to.north - from.north), 1));
    return { beams: { every: floor?.beams?.every ?? system(starts.beamsM), from: b, deg } };
  }
  const a = taps.at(-2) as GroundPoint;
  const run = beamsRun(corners, a, b);
  return run === null ? null : { beams: { every: person(run.every), from: a, deg: run.deg } };
}

/** What two ribs tapped side by side say: one of them, then their spacing along the eave. */
function ribsSaid(
  taps: readonly GroundPoint[],
  along: (at: GroundPoint) => number,
): FloorSaid | null {
  const b = taps.at(-1) as GroundPoint;
  if (taps.length % 2 === 1) return { ribAt: b };
  const a = taps.at(-2) as GroundPoint;
  const ribM = round(Math.abs(along(b) - along(a)), MM);
  if (ribM < STEEL_RIB_M.min || ribM > STEEL_RIB_M.max) return null;
  return { ribAt: a, ribM: person(ribM) };
}

/** What the newest tap of a kind says of the floor; `null` where it says nothing yet. */
function tapSaid(
  document: StudioDocument,
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  facts: { readonly tap: SteelTap; readonly roof: number; readonly taps: readonly GroundPoint[] },
  starts: SteelTapStarts,
): FloorSaid | null {
  const { tap, roof, taps } = facts;
  const id = document.roofs[roof]?.id;
  const at = taps.at(-1);
  if (id === undefined || at === undefined || steelTapWaits(tap, taps.length)) return null;
  const floor = floorOn(document, id);
  const corners = document.roofs[roof]?.corners ?? [];
  switch (tap) {
    case 'screws': {
      const { side, p } = sideAt(scene, document, roof, at);
      const every = floor?.lowBars?.every ?? system(starts.purlinsM);
      return { lowBars: { every, from: Math.max(0, round(upOf(side, p), CM)) } };
    }
    case 'beams':
      return beamsSaid(floor, corners, taps, starts);
    case 'ribs':
      return ribsSaid(taps, (one) => {
        const { side, p } = sideAt(scene, document, roof, one);
        return alongOf(side, p);
      });
    case 'lap':
      return { lapAt: at };
    case 'rib':
      return { ribAt: at };
    case 'drains':
      return { drains: [...(floor?.drains ?? []), at] };
    case 'joints':
      return { joints: [...(floor?.joints ?? []), [taps.at(-2) as GroundPoint, at]] };
    case 'ends':
      return { ends: [...(floor?.ends ?? []), [taps.at(-2) as GroundPoint, at]] };
  }
}

/**
 * The design with the newest of a run of taps on roof `roof` written on its floor, the taps already
 * snapped (`steelTapSnapped`), the newest last; `null` where it writes nothing yet, or what it says
 * lies outside what a floor takes.
 */
export function steelTapped(
  document: StudioDocument,
  scene: Pick<RoofScene, 'faces' | 'levels'>,
  facts: { readonly tap: SteelTap; readonly roof: number; readonly taps: readonly GroundPoint[] },
  starts: SteelTapStarts,
): StudioDocument | null {
  const id = document.roofs[facts.roof]?.id;
  const said = tapSaid(document, scene, facts, starts);
  if (id === undefined || said === null) return null;
  const next = steelFloorsSaid(document, [id], said);
  return next === document ? null : next;
}
