import {
  PICTURE_PLACES,
  type PictureChoice,
  type PicturePlace,
  type Roof,
  type RoofShifts,
  type StudioDocument,
} from './document';
import type { GroundPoint } from './ground';
import type { History } from './history';
import { roofPlaced, roofToCentimetre } from './roof-move';
import type { ValueSetter } from './roof-parts';
import type { RoofSunlight } from './site-sun-shown';

/**
 * Each roof keeps one shape and its own place on each picture (RFC "Lines go with the picture").
 * `roofs` hold the places of the picture on screen (`linesOf`); every other picture the person has
 * opened keeps, in `shiftBy`, each roof's shift from there. A picture never opened has no entry and
 * follows the roofs on screen, so its first visit starts where they stand. A roof with no shift on
 * an opened picture stands there as on screen; a part with none takes its roof's.
 */

/** What the Picture menu picks: a picture the design keeps, or its straight-down view. */
export type PicturePick = PictureChoice | 'straight_down';

const NO_SHIFT: GroundPoint = { east: 0, north: 0 };
const CM = 100;
const toCm = (metres: number) => Math.round(metres * CM) / CM;
/** Corners each kept to the centimetre may differ from one step by up to a centimetre. */
const STEP_TOLERANCE_M = 0.011;

/** The picture whose places `roofs` hold now; a design from before places per picture, its own. */
export function placesShownOf(document: StudioDocument): PicturePlace {
  return document.linesOf ?? (document.picture === 'own' ? 'own' : 'sky');
}

/** The straight-down picture shows: the sky picture, in its straight-down view. */
export function straightDownShown(document: StudioDocument): boolean {
  return document.picture === 'sky' && document.linesOf === 'straight_down';
}

/** A roof's shift on `place` from its place in `roofs`. */
export function roofShiftOn(
  document: StudioDocument,
  roof: Roof,
  place: PicturePlace,
): GroundPoint {
  const shifts = place === placesShownOf(document) ? undefined : document.shiftBy?.[place];
  if (shifts === undefined) return NO_SHIFT;
  const seen = new Set<string>();
  let at: Roof | undefined = roof;
  while (at !== undefined && !seen.has(at.id)) {
    const own = shifts[at.id];
    if (own !== undefined) return own;
    seen.add(at.id);
    const owner: string | undefined = at.partOf ?? at.on;
    at = owner === undefined ? undefined : document.roofs.find((one) => one.id === owner);
  }
  return NO_SHIFT;
}

function shifted(roof: Roof, by: GroundPoint): Roof {
  if (by.east === 0 && by.north === 0) return roof;
  return roofToCentimetre(
    roofPlaced(roof, (corner) => ({ east: corner.east + by.east, north: corner.north + by.north })),
  );
}

/** The design's roofs at their places on `place`: what the height map is read at, on Straight-down. */
export function roofsOn(document: StudioDocument, place: PicturePlace): readonly Roof[] {
  return document.roofs.map((roof) => shifted(roof, roofShiftOn(document, roof, place)));
}

/** The design with each roof at its place on `place`: an older state read beside the one shown. */
export function documentOn(document: StudioDocument, place: PicturePlace): StudioDocument {
  return { ...document, roofs: roofsOn(document, place) };
}

/** A roof at its place on `place`. */
export function roofOn(document: StudioDocument, roof: Roof, place: PicturePlace): Roof {
  return shifted(roof, roofShiftOn(document, roof, place));
}

/**
 * The shifts of every opened picture but `to`, once each roof on screen moves by `stepOf` for that
 * picture: each shift takes the opposite step, so the place it points at stays. A zero shift is
 * written only for a part, which would else take its roof's. Each roof's shift is read from the
 * design `before` the edit: a stair room set free of its roof keeps the place it had from it.
 */
export function shiftsStepped(
  document: StudioDocument,
  to: PicturePlace,
  stepOf: (roof: Roof, place: PicturePlace) => GroundPoint,
  opened: (place: PicturePlace) => boolean,
  before: StudioDocument = document,
): Partial<Record<PicturePlace, RoofShifts>> {
  const shiftBy: Partial<Record<PicturePlace, RoofShifts>> = {};
  const roofsBefore = new Map(before.roofs.map((roof) => [roof.id, roof]));
  for (const place of PICTURE_PLACES) {
    if (place === to || !opened(place)) continue;
    const entries = document.roofs.flatMap((roof) => {
      const old = roofsBefore.get(roof.id);
      const was =
        old === undefined ? roofShiftOn(document, roof, place) : roofShiftOn(before, old, place);
      const step = stepOf(roof, place);
      const east = toCm(was.east - step.east) + 0;
      const north = toCm(was.north - step.north) + 0;
      const part = roof.partOf !== undefined || roof.on !== undefined;
      return east === 0 && north === 0 && !part ? [] : [[roof.id, { east, north }] as const];
    });
    shiftBy[place] = Object.fromEntries(entries);
  }
  return shiftBy;
}

/** Each roof's step, by id: no step for a roof not named. */
const stepsBy =
  (steps: ReadonlyMap<string, GroundPoint>) =>
  (roof: Roof): GroundPoint =>
    steps.get(roof.id) ?? NO_SHIFT;

/**
 * The picture picked: each roof moves to its place there (one change, one Undo step), and the
 * picture left keeps where its roofs stood. No picture keeps no places: it shows the ones before it.
 */
export function pictureSwitched(document: StudioDocument, pick: PicturePick): StudioDocument {
  const picture: PictureChoice = pick === 'straight_down' ? 'sky' : pick;
  const from = placesShownOf(document);
  const to: PicturePlace = pick === 'none' ? from : pick;
  if (to === from) {
    if (document.picture === picture && placesShownOf(document) === to) return document;
    return { ...document, picture, linesOf: to };
  }
  const steps = new Map(document.roofs.map((roof) => [roof.id, roofShiftOn(document, roof, to)]));
  const shiftBy = shiftsStepped(
    document,
    to,
    stepsBy(steps),
    (place) => place === from || document.shiftBy?.[place] !== undefined,
  );
  return {
    ...document,
    picture,
    linesOf: to,
    roofs: document.roofs.map((roof) => shifted(roof, steps.get(roof.id) ?? NO_SHIFT)),
    shiftBy,
  };
}

/**
 * A design as read, its places in line with its picture: a studio of the release before saves the
 * picture alone, so a picture changed there leaves `linesOf` naming another one.
 */
export function placesAligned(document: StudioDocument): StudioDocument {
  const shown = document.linesOf;
  if (shown === undefined) return document;
  if (document.picture === 'own' && shown !== 'own') return pictureSwitched(document, 'own');
  if (document.picture === 'sky' && shown === 'own') return pictureSwitched(document, 'sky');
  return document;
}

/** How far a roof moved whole — every corner by one step — or `null` when it did not. */
function stepOf(was: Roof, now: Roof): GroundPoint | null {
  const first = was.corners[0];
  const moved = now.corners[0];
  if (was.corners.length !== now.corners.length || first === undefined || moved === undefined) {
    return null;
  }
  const step = { east: moved.east - first.east, north: moved.north - first.north };
  if (Math.hypot(step.east, step.north) < STEP_TOLERANCE_M) return null;
  const whole = was.corners.every((corner, i) => {
    const to = now.corners[i] as GroundPoint;
    const off = Math.hypot(to.east - corner.east - step.east, to.north - corner.north - step.north);
    return off < STEP_TOLERANCE_M;
  });
  return whole ? step : null;
}

/**
 * After an edit on screen, each roof moved whole moves on that picture alone: its shift on every
 * other opened picture takes the opposite step. A reshape moves on every picture, as the shape is
 * one. An edit that writes the shifts itself (a switch, the pin moved) is left as it is.
 */
export function placesKept(before: StudioDocument, after: StudioDocument): StudioDocument {
  const kept = after.shiftBy;
  if (kept === undefined || kept !== before.shiftBy) return after;
  if (placesShownOf(before) !== placesShownOf(after)) return after;
  const was = new Map(before.roofs.map((roof) => [roof.id, roof]));
  const steps = new Map<string, GroundPoint>();
  for (const roof of after.roofs) {
    const old = was.get(roof.id);
    const step = old === undefined ? null : stepOf(old, roof);
    if (step !== null) steps.set(roof.id, step);
  }
  if (steps.size === 0) return after;
  const to = placesShownOf(after);
  const opened = (place: PicturePlace) => kept[place] !== undefined;
  const shiftBy = shiftsStepped(after, to, stepsBy(steps), opened, before);
  return { ...after, shiftBy };
}

/**
 * A new step of the history with each roof moved whole kept on the other pictures, counted from
 * the state the change was made on: the one shown (arrow keys joined into one step build on it),
 * else the one before the step (a drag laid on where it began). An Undo or a Redo hands back a
 * state as it was saved, and is left as it is.
 */
export function historyWithPlacesKept(
  before: History<StudioDocument> | null,
  next: History<StudioDocument>,
): History<StudioDocument> {
  if (before !== null) {
    if (next.present === before.past.at(-1) || next.present === before.future[0]) return next;
  }
  const made = next.present;
  const from = [before?.present, next.past.at(-1)].find(
    (state) =>
      state !== undefined &&
      state.shiftBy === made.shiftBy &&
      placesShownOf(state) === placesShownOf(made),
  );
  if (from === undefined) return next;
  const present = placesKept(from, made);
  return present === made ? next : { ...next, present };
}

/**
 * Whose a roof's straight-down place is (`T-M05-002`, M2): as the design records it; on a design
 * from before the record, a roof with no shift of its own on any picture is the system's, and one
 * a person moved on a picture is the person's.
 */
export function truePlaceByOf(document: StudioDocument, roofId: string): ValueSetter {
  const recorded = document.truePlaceBy?.[roofId];
  if (recorded !== undefined) return recorded;
  const shifts = Object.values(document.shiftBy ?? {});
  const own = shifts.some((each) => {
    const shift = each?.[roofId];
    return shift !== undefined && (shift.east !== 0 || shift.north !== 0);
  });
  return own ? 'person' : 'system';
}

/**
 * Each roof's sunlight laid back on the picture shown: it is worked out at the roof's Straight-down
 * place, where the map is lined up, and each metre moves with its roof to where it stands on screen.
 */
export function sunlightOnScreen(
  document: StudioDocument,
  sunlight: Readonly<Record<string, RoofSunlight>>,
): Record<string, RoofSunlight> {
  const onScreen: Record<string, RoofSunlight> = {};
  for (const roof of document.roofs) {
    const read = sunlight[roof.id];
    if (read === undefined) continue;
    const by = roofShiftOn(document, roof, 'straight_down');
    onScreen[roof.id] =
      by.east === 0 && by.north === 0
        ? read
        : {
            ...read,
            cells: read.cells.map((cell) => ({
              ...cell,
              east: cell.east - by.east,
              north: cell.north - by.north,
            })),
          };
  }
  return onScreen;
}
