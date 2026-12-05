import {
  type FoundObject,
  type GroundPoint,
  type ObjectsStepEvent,
  type ObjectsStepState,
  objectMoved,
  objectOfKind,
  objectSpotAt,
  objectsAdded,
  type Roof,
  type RoofScene,
  type SightAt,
  type StudioDocument,
} from '@heliogrid/domain';
import { aKey } from '../client/creation-key';
import { type DragSpot, type HoverSpot, hitOf, neighbourAt, shiftsOf } from './objects-screen-of';
import type { ObjectShown } from './objects-screen-view';

/**
 * What the hand does on the model in the Objects step (`T-M05-003`, frames 7 and 10): the copy that
 * waits under the pointer and the tap that places it; the picked thing taken hold of and dragged,
 * standing on what is under it, and kept once on release — one Undo step.
 */
export interface HandContext {
  readonly present: () => StudioDocument | null;
  readonly commit: (next: StudioDocument | null) => boolean;
  readonly dispatch: (event: ObjectsStepEvent) => void;
  readonly state: ObjectsStepState;
  readonly here: boolean;
  readonly editable: boolean;
  readonly scene: RoofScene;
  readonly shownRoofs: readonly Roof[];
  readonly shown: readonly ObjectShown[];
  readonly offered: readonly FoundObject[];
  readonly setHover: (hover: HoverSpot | null) => void;
  readonly drag: DragSpot | null;
  readonly setDrag: (drag: DragSpot | null) => void;
}

/** A sight straight down on a plan point: the same point at every height. */
const straightDown =
  (at: GroundPoint): SightAt =>
  () =>
    at;

/** The roof's id in the design, by its place; `null` on the ground. */
const roofIdOf = (document: StudioDocument, roof: number | null): string | null =>
  roof === null ? null : (document.roofs[roof]?.id ?? null);

export function handMoves(context: HandContext) {
  const { present, commit, dispatch, state, scene, shown, drag, setDrag } = context;
  /** A place on screen, back at its place in the design: off its roof's shift on the picture. */
  const placeOf = (document: StudioDocument, at: GroundPoint, roof: number | null) => {
    const on = roofIdOf(document, roof);
    const shift = shiftsOf(document, context.shownRoofs)(on);
    return { at: { east: at.east - shift.east, north: at.north - shift.north }, on };
  };
  return {
    /** The pointer over the model, while a kind waits: its glass copy stands under it. */
    hoverAt: (sight: SightAt | null) => {
      if (sight === null || state.job?.kind !== 'placing') {
        context.setHover(null);
        return;
      }
      const spot = objectSpotAt(scene, sight);
      context.setHover(spot === null ? null : { ...spot.at, roof: spot.roof, up: spot.upM });
    },
    /** A tap while a kind waits: it lands where the tap meets a roof, a face or the ground. */
    placeAt: (document: StudioDocument, sight: SightAt) => {
      if (state.job?.kind !== 'placing') return;
      const kind = state.job.what;
      const spot = objectSpotAt(scene, sight);
      if (spot === null) return;
      const place = placeOf(document, spot.at, spot.roof);
      const object =
        neighbourAt(kind, place.at, context.offered) ?? objectOfKind(aKey(), kind, place);
      if (!commit(objectsAdded(document, [object]))) return;
      context.setHover(null);
      dispatch({ type: 'placed', id: object.id, kind });
    },
    grab: (sight: SightAt): boolean => {
      const pick = state.picked;
      if (!context.here || !context.editable || state.job !== null || pick?.kind !== 'placed') {
        return false;
      }
      const hit = hitOf(shown, sight);
      const thing = shown.find((each) => each.id === pick.id);
      // A neighbour's block stands on its scan outline: it is not dragged.
      if (hit?.kind !== 'placed' || hit.id !== pick.id || thing === undefined) return false;
      if (thing.outline !== null) return false;
      // Where the pointer holds it, so the thing never jumps to sit its middle under the pointer.
      const under = objectSpotAt(scene, sight)?.at ?? thing.at;
      setDrag({
        id: thing.id,
        east: thing.at.east,
        north: thing.at.north,
        roof: thing.roof,
        up: thing.footM,
        grip: { east: thing.at.east - under.east, north: thing.at.north - under.north },
      });
      return true;
    },
    dragTo: (sight: SightAt) => {
      if (drag === null) return;
      const under = objectSpotAt(scene, sight);
      if (under === null) return;
      const middle = {
        east: under.at.east + drag.grip.east,
        north: under.at.north + drag.grip.north,
      };
      // It stands on what is under its middle: a roof's top, a face, or the ground.
      const spot = objectSpotAt(scene, straightDown(middle));
      if (spot === null) return;
      setDrag({ ...drag, ...spot.at, roof: spot.roof, up: spot.upM });
    },
    drop: () => {
      const document = present();
      if (drag === null || document === null) return;
      setDrag(null);
      commit(objectMoved(document, drag.id, placeOf(document, drag, drag.roof)));
    },
    dropCancel: () => setDrag(null),
  };
}
