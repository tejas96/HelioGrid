import {
  type FoundObject,
  type GroundPoint,
  type Guide,
  OBJECT_KIND_FACTS,
  type ObjectBox,
  type ObjectKind,
  type ObjectNumber,
  type ObjectPick,
  type ObjectsStepState,
  objectFactsOf,
  objectFoundGroup,
  objectKeepClearOf,
  objectKindOf,
  objectOfKind,
  objectShapeOf,
  objectSlideEnds,
  objectSwitchOf,
  objectsOf,
  objectTurnable,
  objectTypesOf,
  type Read,
  type Roof,
  type SetMetres,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { ObjectsNote } from './objects-note-view';
import type { ObjectPicked } from './objects-screen-view';

/**
 * The Objects step's pure builders (`T-M05-003`): what the 3D view draws, what is picked, what the
 * foot says, and what a tap meets. `use-objects-step.ts` calls them each render.
 */

/**
 * What the finder knows of the site: still reading, `empty` with no height data here, or what it
 * found. A failed site read waits as `loading`: the site data's own note says why.
 */
export type FoundRead = Exclude<Read<readonly FoundObject[]>, { readonly kind: 'failed' }>;

/**
 * A number held on its slider, before it is kept: a size in metres, or the turn in degrees; or a
 * handle on the map held, its width and depth and how far it moved the thing's middle.
 */
export type HeldNumber =
  | { readonly number: ObjectNumber; readonly metres: number }
  | { readonly number: 'turn'; readonly degrees: number }
  | {
      readonly number: 'size';
      readonly width: number;
      readonly depth: number;
      readonly moved: GroundPoint;
    };

/** A size a handle or a slider holds, else the one given. */
export function heldSize(held: HeldNumber | null, number: ObjectNumber, metres: number): number {
  if (held === null) return metres;
  if (held.number === 'size') {
    if (number === 'width') return held.width;
    if (number === 'depth') return held.depth;
    return metres;
  }
  return held.number === number && 'metres' in held ? held.metres : metres;
}

/**
 * Where the copy waiting for a tap stands, and the walls and edges it is pulled flush to; for a
 * neighbour over a scan building, that building's block.
 */
export type HoverSpot = GroundPoint & {
  readonly roof: number | null;
  readonly up: number;
  readonly guides: readonly Guide[];
  readonly block?: FoundObject;
};

/** Where a drag has the thing it holds, on screen, where on it the pointer holds it, and its box. */
export type DragSpot = HoverSpot & {
  readonly id: string;
  readonly grip: GroundPoint;
  readonly box: Omit<ObjectBox, 'at'>;
  /** It has stood anywhere but where it was taken hold of: only then is a release a change. */
  readonly moved: boolean;
};

/** A copy lands beside the thing, this far past its width. */
export const COPY_GAP_M = 0.3;

export const turned = (east: number, north: number, turnDeg: number): GroundPoint => {
  const rad = (-turnDeg * Math.PI) / 180;
  return {
    east: east * Math.cos(rad) - north * Math.sin(rad),
    north: east * Math.sin(rad) + north * Math.cos(rad),
  };
};

/** The shift of a roof on screen from its place in the document; none on the ground. */
export function shiftsOf(document: StudioDocument, shown: readonly Roof[]) {
  const there = new Map(shown.map((roof) => [roof.id, roof.corners[0]]));
  return (roofId: string | null | undefined): GroundPoint => {
    if (roofId === null || roofId === undefined) return { east: 0, north: 0 };
    const own = document.roofs.find((roof) => roof.id === roofId)?.corners[0];
    const seen = there.get(roofId);
    if (own === undefined || seen === undefined) return { east: 0, north: 0 };
    return { east: seen.east - own.east, north: seen.north - own.north };
  };
}

/** The found things still offered: not added, not removed. */
export function offeredOf(
  document: StudioDocument | null,
  found: FoundRead,
): readonly FoundObject[] {
  if (document === null || found.kind !== 'ready') return [];
  const answered = new Set([
    ...(document.objectsSettled ?? []),
    ...objectsOf(document).flatMap((object) => (object.found === undefined ? [] : [object.found])),
  ]);
  return found.value.filter((thing) => !answered.has(thing.key));
}

export const derived = (metres: number): SetMetres => ({
  metres,
  setBy: 'system',
  tier: 'derived',
});

/** A found thing made real, at its true size from the scan. */
export function objectOfFound(thing: FoundObject, kind: ObjectKind = thing.kind): SiteObject {
  const base = objectOfKind(aKey(), kind, { at: thing.at, on: thing.roof });
  return {
    ...base,
    width: derived(thing.width),
    depth: derived(thing.depth),
    height: derived(thing.height),
    found: thing.key,
    ...(thing.outline === null ? {} : { outline: thing.outline }),
  };
}

/** A found thing's outline on the plan: the scan's, or its box, anticlockwise from above. */
export function outlineOfFound(thing: FoundObject): readonly GroundPoint[] {
  if (thing.outline !== null) return thing.outline;
  const w = thing.width / 2;
  const d = thing.depth / 2;
  const { east, north } = thing.at;
  return [
    { east: east - w, north: north - d },
    { east: east + w, north: north - d },
    { east: east + w, north: north + d },
    { east: east - w, north: north + d },
  ];
}

export function pickedOf(
  pick: ObjectPick | null,
  objects: readonly SiteObject[],
  offered: readonly FoundObject[],
  held: HeldNumber | null,
): ObjectPicked | null {
  if (pick === null) return null;
  if (pick.kind === 'found') {
    const thing = offered.find((t) => t.key === pick.key);
    if (thing === undefined) return null;
    const facts = OBJECT_KIND_FACTS[thing.kind];
    return {
      id: `found:${thing.key}`,
      kind: thing.kind,
      found: true,
      canMove: false,
      locked: false,
      shape: null,
      round: facts.form === 'round',
      width: derived(thing.width),
      depth: derived(thing.depth),
      height: derived(thing.height),
      keepClear: { metres: facts.keepClearM, setBy: 'system' },
      turnDeg: 0,
      turnable: false,
      types: null,
      castsShadow: facts.castsShadow,
      blocksPanels: facts.blocksPanels,
      roofPart: facts.inRoofStep === true,
      ends: endsOf(thing.width, thing.depth, thing.height, facts.keepClearM),
    };
  }
  const object = objects.find((o) => o.id === pick.id);
  if (object === undefined) return null;
  const facts = objectFactsOf(object);
  const sized = (number: ObjectNumber, set: SetMetres): SetMetres => {
    const metres = heldSize(held, number, set.metres);
    return metres === set.metres && held?.number !== number ? set : { metres, setBy: 'person' };
  };
  return {
    id: object.id,
    kind: objectKindOf(object.kind),
    found: false,
    canMove: facts.canMove && object.locked !== true,
    locked: object.locked === true,
    shape: object.outline === undefined ? objectShapeOf(object) : null,
    round: facts.form === 'round',
    width: sized('width', object.width),
    depth: sized('depth', object.depth),
    height: sized('height', object.height),
    keepClear: sized(
      'keepClear',
      object.keepClear ?? { metres: objectKeepClearOf(object), setBy: 'system' },
    ),
    turnDeg: held?.number === 'turn' ? held.degrees : object.turnDeg,
    turnable: objectTurnable(object),
    types: objectTypesOf(objectKindOf(object.kind)),
    castsShadow: objectSwitchOf(object, 'castsShadow'),
    blocksPanels: objectSwitchOf(object, 'blocksPanels'),
    roofPart: false,
    ends: endsOf(
      object.width.metres,
      object.depth.metres,
      object.height.metres,
      objectKeepClearOf(object),
    ),
  };
}

/** Each number's slider ends round its value now. */
const endsOf = (width: number, depth: number, height: number, keepClear: number) => ({
  width: objectSlideEnds('width', width),
  depth: objectSlideEnds('depth', depth),
  height: objectSlideEnds('height', height),
  keepClear: objectSlideEnds('keepClear', keepClear),
});

/** Check one by one says a found thing's height roughly: to a tenth of a metre. */
const TENTHS = 10;

/** The note the job in hand or the picked thing gives: placing, the design full, a roof part, check one by one. */
function noteInHand(
  state: ObjectsStepState,
  offered: readonly FoundObject[],
  full: boolean,
  picked: ObjectPicked | null,
  checkTotal: number,
  bumpKey: string | null,
): ObjectsNote | null {
  if (full) return { kind: 'full' };
  if (state.job?.kind === 'placing') return { kind: 'placing', what: state.job.what };
  if (picked?.found !== true) return null;
  if (OBJECT_KIND_FACTS[picked.kind].inRoofStep === true) {
    return { kind: 'roof_part', what: picked.kind };
  }
  if (bumpKey !== null && picked.id === `found:${bumpKey}`) {
    const { kind, width, height } = picked;
    return { kind: 'bump', what: kind, widthM: width.metres, heightM: height.metres };
  }
  if (state.checking === null) return null;
  const thing = offered.find((each) => `found:${each.key}` === picked.id);
  // Each answer takes one from the offered: the one in hand is the next of the total.
  const of = Math.max(checkTotal, offered.length);
  return thing === undefined
    ? null
    : {
        kind: 'checking',
        at: of - offered.length + 1,
        of,
        what: thing.kind,
        heightM: Math.round(thing.height * TENTHS) / TENTHS,
        check: !thing.sure,
      };
}

/** The note the finder gives once, when the step opens: what it found, nothing, or no data. */
function noteOfFinds(offered: readonly FoundObject[], found: FoundRead): ObjectsNote | null {
  if (found.kind === 'empty') return { kind: 'no_height_data' };
  if (found.kind !== 'ready') return null;
  const real = offered.filter((thing) => OBJECT_KIND_FACTS[thing.kind].inRoofStep !== true);
  if (real.length === 0) return found.value.length === 0 ? { kind: 'nothing_found' } : null;
  const counts = { trees: 0, neighbours: 0, tanks: 0, others: 0 };
  for (const thing of real) counts[objectFoundGroup(thing.kind)] += 1;
  return { kind: 'found', counts };
}

/** The foot's one note in the Objects step; `null` with nothing to say. */
export function noteOf(input: {
  state: ObjectsStepState;
  offered: readonly FoundObject[];
  found: FoundRead;
  full: boolean;
  picked: ObjectPicked | null;
  /** How many found things Check one by one started with. */
  checkTotal: number;
  /** The finder's key of the bump a tap named (frame 8); `null` with none. */
  bumpKey: string | null;
  /** The design holds as many things as it can (`OBJECTS_MAX`): nothing found is offered to add. */
  atCap: boolean;
}): ObjectsNote | null {
  const { state, offered, found, full, picked, checkTotal, bumpKey, atCap } = input;
  // At the cap a found thing picked says so at once, never offering a Keep that cannot keep.
  const fullNow = full || (atCap && picked?.found === true);
  const inHand = noteInHand(state, offered, fullNow, picked, checkTotal, bumpKey);
  if (inHand !== null || state.foundSeen) return inHand;
  // The Found note counts what the finder found: a bump a tap named is not among it. At the cap
  // the note says the design is full in its place, so Add all is never offered to fail.
  const finds = noteOfFinds(
    offered.filter((thing) => thing.key !== bumpKey),
    found,
  );
  return atCap && finds?.kind === 'found' ? { kind: 'full' } : finds;
}
