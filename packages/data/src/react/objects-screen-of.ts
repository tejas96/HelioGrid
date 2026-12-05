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
  objectRoundInPlan,
  objectSlideEnds,
  objectSwitchOf,
  objectsOf,
  type Read,
  type Roof,
  type SetMetres,
  type SightAt,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import type { ObjectPicked, ObjectShown, ObjectsNote } from './objects-screen-view';

/**
 * The Objects step's pure builders (`T-M05-003`): what the 3D view draws, what is picked, what the
 * foot says, and what a tap meets. `use-objects-step.ts` calls them each render.
 */

/**
 * What the finder knows of the site: still reading, `empty` with no height data here, or what it
 * found. A failed site read waits as `loading`: the site data's own note says why.
 */
export type FoundRead = Exclude<Read<readonly FoundObject[]>, { readonly kind: 'failed' }>;

/** A number held on its slider, before it is kept: a size in metres, or the turn in degrees. */
export type HeldNumber =
  | { readonly number: ObjectNumber; readonly metres: number }
  | { readonly number: 'turn'; readonly degrees: number };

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

/** A finger's reach round a thing, in metres, so a small thing is easy to hit. */
const REACH_M = 0.3;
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

/** Where a sight line meets a thing's box first, as its height; `null` when it misses. */
function hitHeight(thing: ObjectShown, sight: SightAt): number | null {
  const halfW = thing.width / 2 + REACH_M;
  const halfD = thing.depth / 2 + REACH_M;
  for (let k = 8; k >= 0; k -= 1) {
    const up = thing.footM + (thing.height * k) / 8;
    const p = sight(up);
    if (p === null) continue;
    const local = turned(p.east - thing.at.east, p.north - thing.at.north, -thing.turnDeg);
    if (Math.abs(local.east) <= halfW && Math.abs(local.north) <= halfD) return up;
  }
  return null;
}

export function hitOf(shown: readonly ObjectShown[], sight: SightAt): ObjectPick | null {
  let best: { pick: ObjectPick; up: number } | null = null;
  for (const thing of shown) {
    if (thing.id === 'ghost') continue;
    const up = hitHeight(thing, sight);
    if (up === null || (best !== null && up <= best.up)) continue;
    const pick: ObjectPick = thing.id.startsWith('found:')
      ? { kind: 'found', key: thing.id.slice('found:'.length) }
      : { kind: 'placed', id: thing.id };
    best = { pick, up };
  }
  return best?.pick ?? null;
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
      round: facts.form === 'round',
      width: derived(thing.width),
      depth: derived(thing.depth),
      height: derived(thing.height),
      keepClear: { metres: facts.keepClearM, setBy: 'system' },
      turnDeg: 0,
      turnable: false,
      castsShadow: facts.castsShadow,
      blocksPanels: facts.blocksPanels,
      roofPart: facts.inRoofStep === true,
      ends: endsOf(thing.width, thing.depth, thing.height, facts.keepClearM),
    };
  }
  const object = objects.find((o) => o.id === pick.id);
  if (object === undefined) return null;
  const facts = objectFactsOf(object);
  const sized = (number: ObjectNumber, set: SetMetres): SetMetres =>
    held !== null && held.number === number && 'metres' in held
      ? { metres: held.metres, setBy: 'person' }
      : set;
  return {
    id: object.id,
    kind: objectKindOf(object.kind),
    found: false,
    canMove: facts.canMove,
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

/** A thing added by hand with sides to turn: not round in plan, and no neighbour's outline. */
export const objectTurnable = (object: SiteObject): boolean =>
  !objectRoundInPlan(objectKindOf(object.kind)) && object.outline === undefined;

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
}): ObjectsNote | null {
  const { state, offered, found, full, picked, checkTotal, bumpKey } = input;
  const inHand = noteInHand(state, offered, full, picked, checkTotal, bumpKey);
  if (inHand !== null || state.foundSeen) return inHand;
  // The Found note counts what the finder found: a bump a tap named is not among it.
  return noteOfFinds(
    offered.filter((thing) => thing.key !== bumpKey),
    found,
  );
}
