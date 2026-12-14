import type { PanelMarketFacts } from '../format/panel-facts';
import type { Roof, StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { objectsOf } from './objects-edit';
import { squareRound } from './panel-quads';
import { rodKeeps } from './panel-rods';
import { besideThing, thingBox, thingHalves } from './panel-thing-box';
import { needsSun, OPENS_UP } from './panels-cut';
import { roofKindOf, standsOn } from './roof-kind';
import type { RoofFacts } from './roof-levels';
import type { RoofScene } from './roof-scene';
import { stairsOf } from './roof-stairs';
import type { RoofsWorked } from './roof-worked';
import {
  type ObjectKind,
  objectFactsOf,
  objectKeepClearOf,
  objectKindOf,
  objectShapeOf,
  objectSwitchOf,
  type SiteObject,
} from './site-objects';

/** What keeps panels off a part of a roof (`T-M05-004`), each with the ground it takes and its reason. */

/** What the rooms are read from: a design, its 3D model and what was worked out of it. */
export interface RoomInput {
  readonly document: StudioDocument;
  readonly facts: RoofFacts;
  readonly panel: PanelMarketFacts;
  readonly scene: Pick<RoofScene, 'faces' | 'levels'>;
  readonly worked: RoofsWorked;
}

/** Why a part of a roof stays empty for what stands there. */
export type BlockReason =
  /** A thing: its own gap round it. */
  | 'thing'
  /** It must stay open to the sky: a hatch, a skylight, a vent, a chimney. */
  | 'opening'
  /** The clear path in front of the stairs. */
  | 'stairs'
  /** The place people come up, where no stairs say it. */
  | 'way_up'
  /** An open shed stands over it. */
  | 'shed'
  /** An area a person keeps free. */
  | 'free'
  /** A lightning rod. */
  | 'rod'
  /** A way across the rows. */
  | 'cross_way';

export interface RoomBlock {
  readonly why: BlockReason;
  readonly ring: readonly GroundPoint[];
  /** The thing, the area or the roof it is for, by id. */
  readonly id?: string;
  /**
   * A raised row may stand over it once its low edge is this far over the roof; absent, nothing ever
   * does.
   */
  readonly overM?: number;
  /** The thing itself, where it needs the sun: a row on its sun side keeps a winter gap from it. */
  readonly sunRing?: readonly GroundPoint[];
}

/** The things a raised row may stand over: a lid is reached from below. */
const STANDS_UNDER: ReadonlySet<ObjectKind> = new Set<ObjectKind>([
  'water_tank',
  'water_tank_stand',
  'water_tank_rcc',
  'ac_unit',
  'hvac',
]);
/** Whether a raised row may stand over a thing of this kind. */
export const standsUnderRow = (kind: ObjectKind): boolean => STANDS_UNDER.has(kind);

/** A round thing's corners, outside its circle: no panel cuts into its gap. */
const ROUND_CORNERS = 16;

/** The ground a thing keeps clear, its gap with it. */
export function thingRing(object: SiteObject, gapM: number): GroundPoint[] {
  if (objectShapeOf(object) !== 'round') return thingBox(object, gapM);
  const { w, d } = thingHalves(object, gapM);
  const out = 1 / Math.cos(Math.PI / ROUND_CORNERS);
  return Array.from({ length: ROUND_CORNERS }, (_, i) => {
    const way = (2 * Math.PI * i) / ROUND_CORNERS;
    return besideThing(object, w * out * Math.cos(way), d * out * Math.sin(way));
  });
}

/** The things on a roof that keep panels away. */
function thingBlocks(input: RoomInput, roof: Roof): RoomBlock[] {
  return objectsOf(input.document).flatMap((object): RoomBlock[] => {
    if (object.on !== roof.id || !objectSwitchOf(object, 'blocksPanels')) return [];
    if (objectFactsOf(object).inRoofStep === true) return [];
    const kind = objectKindOf(object.kind);
    const ring = thingRing(object, objectKeepClearOf(object));
    const over = standsUnderRow(kind) ? { overM: object.height.metres + input.panel.overLidM } : {};
    const sun = needsSun(object) ? { sunRing: thingRing(object, 0) } : {};
    const why = OPENS_UP.has(kind) ? 'opening' : 'thing';
    return [{ why, ring, id: object.id, ...over, ...sun }];
  });
}

/** Half the side of the ground kept at a place people come up: room to step off a ladder. */
const WAY_UP_HALF_M = 0.45;

/** The clear ground where people come onto a roof: before its stairs, and where a person set it. */
function wayUpBlocks(input: RoomInput, index: number, roof: Roof): RoomBlock[] {
  const { document, facts, worked } = input;
  const stairs = stairsOf(document, worked.edges, facts.clearPathM);
  const holder = stairs === null ? undefined : document.roofs[stairs.roof];
  const onto =
    stairs === null || holder === undefined
      ? null
      : stairs.outside
        ? stairs.roof
        : standsOn(document, holder);
  const path: RoomBlock[] =
    stairs !== null && onto === index ? [{ why: 'stairs', ring: stairs.strip }] : [];
  const set = (document.panels?.safety.waysUp ?? [])
    .filter((way) => way.on === roof.id)
    .map(({ id, at }): RoomBlock => ({ why: 'way_up', ring: squareRound(at, WAY_UP_HALF_M), id }));
  return [...path, ...set];
}

/** The open sheds that stand over a roof: panels go on the shed, never under it. */
const shedBlocks = (document: StudioDocument, index: number): RoomBlock[] =>
  document.roofs.flatMap((other): RoomBlock[] =>
    roofKindOf(other) === 'open_shed' && standsOn(document, other) === index
      ? [{ why: 'shed', ring: other.corners, id: other.id }]
      : [],
  );

/** Everything that keeps panels off a roof inside its edge gap. */
export function roomBlocksOf(input: RoomInput, index: number, roof: Roof): readonly RoomBlock[] {
  const { document } = input;
  const free = (document.panels?.keepFree ?? [])
    .filter((area) => area.on === roof.id)
    .map((area): RoomBlock => ({ why: 'free', ring: area.corners, id: area.id }));
  const rods = (document.panels?.safety.rods ?? [])
    .filter((rod) => rod.on === roof.id)
    .map(({ id, at }): RoomBlock => ({ why: 'rod', ring: rodKeeps(at), id }));
  return [
    ...thingBlocks(input, roof),
    ...rods,
    ...wayUpBlocks(input, index, roof),
    ...shedBlocks(document, index),
    ...free,
  ];
}
