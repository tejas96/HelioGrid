import {
  type FoundObject,
  type GroundPoint,
  OBJECT_KIND_FACTS,
  type ObjectDrawn,
  type ObjectNumber,
  type ObjectsStepState,
  objectDrawPlanOf,
  objectFactsOf,
  objectFootAt,
  objectKeepClearOf,
  objectKindOf,
  objectPartsAt,
  objectPartsCount,
  objectRoundInPlan,
  objectSpanOf,
  objectSwitchOf,
  type Roof,
  type RoofScene,
  type SiteObject,
  type StudioDocument,
} from '@heliogrid/domain';
import {
  type DragSpot,
  type HeldNumber,
  type HoverSpot,
  objectTurnable,
  shiftsOf,
} from './objects-screen-of';
import type { ObjectShown } from './objects-screen-view';

/**
 * What the 3D view draws in the Objects step (`T-M05-003`): each thing at its place on screen, on
 * its roof's top there; each found thing still glass with its ring; the copy that waits for a tap.
 * The draw plan keeps them all inside the frame budget.
 */
interface PlacedContext {
  readonly shift: (roofId: string | null | undefined) => GroundPoint;
  readonly roofIndex: ReadonlyMap<string, number>;
  readonly scene: RoofScene;
  readonly plan: ReadonlyMap<string, ObjectDrawn>;
  readonly pickedId: string | null;
  readonly held: HeldNumber | null;
  /** The thing a drag holds, where the pointer has it. */
  readonly drag: DragSpot | null;
  /** The scan's ground at a point on screen: where a neighbour's block stands. */
  readonly groundAt: (at: GroundPoint) => number;
}

/** Where a thing shows: where a drag has it, else at its place on screen, on its roof there. */
function whereShown(object: SiteObject, { shift, roofIndex, drag }: PlacedContext) {
  if (drag?.id === object.id) {
    return { at: { east: drag.east, north: drag.north }, roof: drag.roof, dragged: drag };
  }
  const s = shift(object.on);
  const roof = object.on === undefined ? null : (roofIndex.get(object.on) ?? null);
  const at = { east: object.at.east + s.east, north: object.at.north + s.north };
  return { at, roof, dragged: null };
}

/** A thing on the design, as drawn: on screen, on its roof's top there, a number in hand shown. */
function placedShown(object: SiteObject, context: PlacedContext): ObjectShown {
  const { shift, scene, plan, pickedId, held, groundAt } = context;
  const s = shift(object.on);
  const { at, roof, dragged } = whereShown(object, context);
  const facts = objectFactsOf(object);
  const on = objectSwitchOf(object, 'castsShadow');
  const isPicked = pickedId === object.id;
  const inHand = isPicked ? held : null;
  const size = (number: ObjectNumber, set: number) =>
    inHand !== null && inHand.number === number && 'metres' in inHand ? inHand.metres : set;
  const part = {
    width: size('width', object.width.metres),
    depth: size('depth', facts.form === 'round' ? object.width.metres : object.depth.metres),
  };
  const turnDeg = inHand?.number === 'turn' ? inHand.degrees : object.turnDeg;
  // A neighbour's block stands on the scan's ground there, never the datum.
  const footM =
    object.outline === undefined ? (dragged?.up ?? objectFootAt(scene, roof, at)) : groundAt(at);
  // A thing in rows: each part on its roof's top there, or on the ground past the roof's edge.
  const parts =
    object.rows === undefined
      ? [{ at, footM }]
      : objectPartsAt(at, turnDeg, part, object.rows).map((p) => ({
          at: p,
          footM: dragged?.up ?? objectFootAt(scene, roof, p, groundAt(p)),
        }));
  const span = objectSpanOf(part, object.rows);
  return {
    id: object.id,
    kind: objectKindOf(object.kind),
    form: facts.form,
    roundInPlan: objectRoundInPlan(objectKindOf(object.kind)),
    turnable: objectTurnable(object),
    model: facts.model,
    modelSize: facts.size,
    drawn: plan.get(object.id) ?? 'lod0',
    at,
    footM,
    roof,
    width: span.width,
    depth: span.depth,
    height: size('height', object.height.metres),
    part,
    parts,
    turnDeg,
    outline:
      object.outline?.map((p) => ({ east: p.east + s.east, north: p.north + s.north })) ?? null,
    look: on ? 'real' : 'glass',
    ring: isPicked ? 'picked' : null,
    keepClearM: isPicked ? size('keepClear', objectKeepClearOf(object)) : null,
    // A found thing keeps the scan's own shade: only a thing added by hand casts from its model.
    casts: on && object.found === undefined,
  };
}

/** Nothing on the design, found, previewed or waiting to be placed. */
const nothingToShow = (
  objects: readonly unknown[],
  offered: readonly unknown[],
  preview: readonly unknown[],
  placing: boolean,
) => objects.length + offered.length + preview.length === 0 && !placing;

/** Nothing to draw: one list for every render. */
const NOTHING_SHOWN: readonly ObjectShown[] = [];

/** The shown id of what is picked. */
const pickedIdOf = (state: ObjectsStepState): string | null =>
  state.picked === null
    ? null
    : state.picked.kind === 'placed'
      ? state.picked.id
      : `found:${state.picked.key}`;

/** A found thing still glass, with its ring. */
function foundShown(
  thing: FoundObject,
  plan: ReadonlyMap<string, ObjectDrawn>,
  pickedId: string | null,
  roofIndex: ReadonlyMap<string, number>,
): ObjectShown {
  const facts = OBJECT_KIND_FACTS[thing.kind];
  const id = `found:${thing.key}`;
  return {
    id,
    kind: thing.kind,
    form: facts.form,
    roundInPlan: objectRoundInPlan(thing.kind),
    turnable: false,
    model: facts.model,
    modelSize: facts.size,
    drawn: plan.get(id) ?? 'lod0',
    at: thing.at,
    footM: thing.footM,
    roof: thing.roof === null ? null : (roofIndex.get(thing.roof) ?? null),
    width: thing.width,
    depth: thing.depth,
    height: thing.height,
    part: { width: thing.width, depth: thing.depth },
    parts: [{ at: thing.at, footM: thing.footM }],
    turnDeg: 0,
    outline: thing.outline,
    look: 'glass',
    ring: pickedId === id ? 'picked' : thing.sure ? 'sure' : 'check',
    keepClearM: null,
    casts: false,
  };
}

/** The glass copy that waits for a tap, where the pointer is. */
function ghostShown(state: ObjectsStepState, hover: HoverSpot | null): ObjectShown | null {
  const job = state.job;
  if (job?.kind !== 'placing' || hover === null) return null;
  const facts = OBJECT_KIND_FACTS[job.what];
  const { block } = hover;
  const size = block === undefined ? facts.size : block;
  const at = { east: hover.east, north: hover.north };
  return {
    id: 'ghost',
    kind: job.what,
    form: facts.form,
    roundInPlan: objectRoundInPlan(job.what),
    turnable: false,
    model: facts.model,
    modelSize: facts.size,
    drawn: 'lod0',
    at,
    footM: hover.up,
    roof: hover.roof,
    width: size.width,
    depth: size.depth,
    height: size.height,
    part: { width: size.width, depth: size.depth },
    parts: [{ at, footM: hover.up }],
    turnDeg: 0,
    // A neighbour over a scan building shows that building's block (frame 9).
    outline: block?.outline ?? null,
    look: 'glass',
    // The copy in hand wears the picked ring (frame 7).
    ring: 'picked',
    keepClearM: null,
    casts: false,
  };
}

export function shownOf(input: {
  document: StudioDocument;
  shownRoofs: readonly Roof[];
  scene: RoofScene;
  objects: readonly SiteObject[];
  offered: readonly FoundObject[];
  state: ObjectsStepState;
  held: HeldNumber | null;
  hover: HoverSpot | null;
  /** Glass copies Rows, Mirror or Best spot show before they are placed. */
  preview: readonly SiteObject[];
  drag: DragSpot | null;
  groundAt: (at: GroundPoint) => number;
}): readonly ObjectShown[] {
  const { document, shownRoofs, scene, objects, offered, state, held, hover, preview, drag } =
    input;
  if (nothingToShow(objects, offered, preview, state.job?.kind === 'placing' && hover !== null)) {
    return NOTHING_SHOWN;
  }
  const shift = shiftsOf(document, shownRoofs);
  const roofIndex = new Map(document.roofs.map((roof, i) => [roof.id, i]));
  const middle = scene.prisms[0]?.outer[0] ?? { east: 0, north: 0 };
  const pickedId = pickedIdOf(state);
  // The picked thing matters most: it is drawn whole, even a tree past the ones drawn in full.
  const rank = (id: string, at: GroundPoint) =>
    id === pickedId ? -1 : Math.hypot(at.east - middle.east, at.north - middle.north);
  const plan = objectDrawPlanOf([
    ...objects.map((o) => ({
      id: o.id,
      kind: o.kind,
      rank: rank(o.id, o.at),
      corners: o.outline?.length,
      parts: objectPartsCount(o),
    })),
    ...offered.map((t) => ({
      id: `found:${t.key}`,
      kind: t.kind,
      rank: rank(`found:${t.key}`, t.at),
      corners: t.outline?.length,
    })),
  ]);
  const context = { shift, roofIndex, scene, plan, pickedId, held, drag, groundAt: input.groundAt };
  const things: ObjectShown[] = objects.map((object) => placedShown(object, context));
  for (const copy of preview) {
    things.push({
      ...placedShown(copy, context),
      drawn: 'lod0',
      look: 'glass',
      ring: null,
      keepClearM: null,
      casts: false,
    });
  }

  for (const thing of offered) things.push(foundShown(thing, plan, pickedId, roofIndex));
  const ghost = ghostShown(state, hover);
  if (ghost !== null) things.push(ghost);
  return things;
}
