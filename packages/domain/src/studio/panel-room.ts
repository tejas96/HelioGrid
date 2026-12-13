import type { PanelMarketFacts } from '../format/panel-facts';
import type { Roof, StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { objectsOf } from './objects-edit';
import { type RoomBlock, type RoomInput, roomBlocksOf } from './panel-room-blocks';
import { LEVEL_GROUND, type RowGround } from './panel-rows';
import { movedIn, type Plane, planeOf } from './roof-cuts';
import type { FaceEdge } from './roof-faces';
import { carvedOutOf, roofKindOf } from './roof-kind';
import { type RoofFacts, roofMaterialNow, roofShapeNow } from './roof-levels';
import { isRoofFixedLike, materialMounting, type RoofMounting } from './roof-material';
import { parapetInM, parapetNow } from './roof-open-edges';
import { farFromEdge } from './roof-polygons';
import type { SceneFace } from './roof-scene';
import { faceEdgeIn, type SideSpare, setbackLines } from './roof-setback';
import type { RoofsWorked } from './roof-worked';

/**
 * Where on a design's roofs a panel may stand (`T-M05-004`): each flat roof, and each side of a
 * sloped one, as the ground inside its edge gap, and everything on it that keeps panels away, each
 * with its reason. The fill, the reasons an empty place gives and the way people walk all read it.
 */

/** Why a roof takes no panel at all. */
export type NoPanels =
  /** Its material holds none: glass, polycarbonate, thatch. */
  | 'material'
  /** No flat place: a dome. */
  | 'shape'
  /** No wall stops a fall from it: a stair room's top, until a person puts panels there. */
  | 'no_wall';

/** One place panels may go: a flat roof, or one side of a sloped roof. */
export interface PanelRoom {
  readonly roof: number;
  /** The roof's id. */
  readonly on: string;
  /** Which of its roof's sides it is; `null` on a flat roof. */
  readonly side: number | null;
  readonly ground: RowGround;
  /** How high its surface stands above the datum at a place. */
  readonly deck: Plane;
  /** The ground inside the edge gap, the photo's spare left out: rings as `setbackLines` gives them. */
  readonly usable: readonly (readonly GroundPoint[])[];
  readonly blocks: readonly RoomBlock[];
}

/** A roof as the Panels step reads it. */
export interface RoofRooms {
  readonly roof: number;
  readonly on: string;
  readonly mounting: RoofMounting;
  readonly none: NoPanels | null;
  readonly rooms: readonly PanelRoom[];
}

const RADIANS = Math.PI / 180;
const FULL_TURN = 360;

/** How panels are fixed on a roof. */
export function roofMountingOf(roof: Roof): RoofMounting {
  const like = roof.material?.fixedLike;
  return materialMounting(
    roofMaterialNow(roof),
    like !== undefined && isRoofFixedLike(like) ? like : null,
  );
}

/** The spare kept along each side of a roof that was traced from a photo. */
const spareOf =
  (roof: Roof, panel: PanelMarketFacts): SideSpare =>
  (side) =>
    roof.edges[side] === 'traced' ? panel.photoSpareM : 0;

/** Whether a wall or a railing that stops a fall runs along the open edge of a roof. */
function wallStopsFall(worked: RoofsWorked, index: number, panel: PanelMarketFacts): boolean {
  return (worked.edges[index] ?? []).every((side) =>
    side.every((edge) => edge.other !== null || (edge.wall && edge.metres >= panel.fallWallM)),
  );
}

/** Why a roof holds no panel; `null` where it does. */
function noPanelsOn(input: RoomInput, index: number, roof: Roof): NoPanels | null {
  if (roofMountingOf(roof) === 'none') return 'material';
  if (roofShapeNow(roof, input.facts) === 'dome') return 'shape';
  if (roofKindOf(roof) !== 'stair_room') return null;
  // Panels on a stair room are a person's own choice: their card holds it.
  const asked = input.document.panels?.setups.some((setup) => setup.on === roof.id) === true;
  return asked || wallStopsFall(input.worked, index, input.panel) ? null : 'no_wall';
}

/** The slope and the fall of a plane. */
function groundOf(deck: Plane): RowGround {
  const steep = Math.hypot(deck.b, deck.c);
  return {
    slopeDeg: Math.atan(steep) / RADIANS,
    downDeg: (Math.atan2(-deck.b, -deck.c) / RADIANS + FULL_TURN) % FULL_TURN,
  };
}

/** How far panels keep from one edge of a side, along the side. */
function edgeInOf(input: RoomInput, index: number, roof: Roof) {
  const { document, facts, panel, worked } = input;
  const wallIn = parapetInM(parapetNow(document, roof, facts));
  const own = facts.setbackByEdge;
  const lined = (hipOrValley: number): RoofFacts => ({
    ...facts,
    setbackByEdge: {
      eave: own?.eave ?? null,
      gableEnd: own?.gableEnd ?? null,
      ridge: own?.ridge ?? panel.ridgeM,
      hipOrValley: own?.hipOrValley ?? hipOrValley,
    },
  });
  const ridged = lined(panel.ridgeM);
  const valleyed = lined(panel.valleyM);
  const rims = carvedOutOf(document, roof);
  return (from: GroundPoint, to: GroundPoint, kind: FaceEdge): number => {
    const middle = { east: (from.east + to.east) / 2, north: (from.north + to.north) / 2 };
    const outer = farFromEdge(middle, roof.corners) < RIM_M;
    // A step up inside the roof: a monitor's raised middle, a sawtooth's glass. A hole's rim is not.
    if (kind === 'wall' && !outer) {
      const rim = rims.some((hole) => farFromEdge(middle, hole.corners) < RIM_M);
      if (!rim) return panel.wallGapM;
    }
    // A one-way roof's high edge is named a ridge, and it is still the roof's own edge.
    const edge = { from, to, kind: outer && own === null ? ('eave' as const) : kind };
    const by = kind === 'valley' ? valleyed : ridged;
    return faceEdgeIn(roof, worked.edges[index] ?? [], wallIn, by, edge, spareOf(roof, panel));
  };
}
/** An edge this near a hole's outline is its rim, in metres. */
const RIM_M = 0.01;

/** One side of a sloped roof as a place for panels. */
function sideRoom(
  input: RoomInput,
  at: { readonly index: number; readonly roof: Roof; readonly side: number },
  face: SceneFace,
  inOf: ReturnType<typeof edgeInOf>,
  blocks: readonly RoomBlock[],
): PanelRoom {
  const deck = planeOf(face.corners);
  const ground = groundOf(deck);
  // The setback is measured along the side: from above it is shorter.
  const along =
    input.facts.setbackMeasure === 'along_face' ? Math.cos(ground.slopeDeg * RADIANS) : 1;
  const distances = face.corners.map((from, i) => {
    const to = face.corners[(i + 1) % face.corners.length] as GroundPoint;
    return inOf(from, to, face.edges[i] ?? 'eave') * along;
  });
  const own = at.roof.setback?.metres ?? input.facts.setbackM;
  const holes = face.holes.map((hole) => ({
    corners: hole,
    distances: hole.map(() => own * along),
  }));
  return {
    roof: at.index,
    on: at.roof.id,
    side: at.side,
    ground,
    deck,
    usable: movedIn(face.corners, distances, holes),
    blocks,
  };
}

/** Where panels may go on one roof. */
function roomsOn(input: RoomInput, index: number, roof: Roof): PanelRoom[] {
  const { document, facts, panel, scene } = input;
  const blocks = roomBlocksOf(input, index, roof);
  const sides = scene.faces.filter((face) => face.roof === index);
  if (sides.length > 0) {
    const inOf = edgeInOf(input, index, roof);
    return sides.map((face, side) => sideRoom(input, { index, roof, side }, face, inOf, blocks));
  }
  return [
    {
      roof: index,
      on: roof.id,
      side: null,
      ground: LEVEL_GROUND,
      deck: { a: scene.levels[index]?.topM ?? 0, b: 0, c: 0 },
      usable: setbackLines(document, index, facts, spareOf(roof, panel)),
      blocks,
    },
  ];
}

/** Every roof of the design with the places its panels may go, in the design's order. */
export function panelRoomsOf(input: RoomInput): readonly RoofRooms[] {
  return input.document.roofs.flatMap((roof, index): RoofRooms[] => {
    if (roofKindOf(roof) === 'hole') return [];
    const none = noPanelsOn(input, index, roof);
    return [
      {
        roof: index,
        on: roof.id,
        mounting: roofMountingOf(roof),
        none,
        rooms: none === null ? roomsOn(input, index, roof) : [],
      },
    ];
  });
}

/** The things of the design that stand on a roof. */
export const thingsOn = (document: StudioDocument, roof: Roof) =>
  objectsOf(document).filter((object) => object.on === roof.id);
