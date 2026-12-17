import type { Coordinate } from '../format/areas';
import { EMPTY_STUDIO_DOCUMENT, type PicturePlace, type StudioDocument } from './document';
import { type GroundPoint, groundOf } from './ground';
import { objectShiftsStepped } from './object-places';
import { panelsPlaced } from './panel-places';
import { panelsCleared, panelsHoldPlace } from './panels-ride';
import { placesShownOf, shiftsStepped, straightDownShown } from './picture-places';
import { pastReach } from './roof-check';
import { roofPlaced } from './roof-move';
import { ridersPastReach } from './roof-riders';
import { steelPlaced } from './steel-places';
import { steelCleared, steelHoldsPlace, steelKeptInStep } from './steel-ride';

/**
 * How far the pin may move and still be the same site, in metres: a fix onto the right house. The
 * old spot then still lies on the sky picture's surround round the new pin (about 180 m across), so every
 * roof stays where it was drawn. Further, the pin names another site: its roofs would lie off the
 * map, where the camera never goes.
 */
export const PIN_FIX_REACH_M = 75;

/**
 * What the site's drawings become when its pin moves: each design's document, or `null` where it
 * is not written; `refused` when roofs would be left behind and the person was not asked yet.
 */
export type DrawingsAfterPinMove =
  | { readonly kind: 'refused' }
  | { readonly kind: 'done'; readonly documents: readonly (StudioDocument | null)[] };

const samePin = (left: Coordinate, right: Coordinate) =>
  left.latitude === right.latitude && left.longitude === right.longitude;

/**
 * A roof is stored in metres from the pin, on a picture stretched about the pin by `pictureScale`
 * (`roof-length.ts`), so a fixed pin carries every roof back by its shift, stretched the same:
 * each roof stays on the house it was drawn on. `null` when a corner would leave the site's reach.
 */
function drawingMovedBy(document: StudioDocument, shift: GroundPoint): StudioDocument | null {
  const east = shift.east * document.pictureScale;
  const north = shift.north * document.pictureScale;
  const back = (c: GroundPoint) => ({ east: c.east - east, north: c.north - north });
  // The straight-down picture is in true metres: its places go back by the shift unstretched.
  const stepOf = (place: PicturePlace): GroundPoint =>
    place === 'straight_down' ? shift : { east, north };
  const shown = stepOf(placesShownOf(document));
  const stepped = (c: GroundPoint) => ({ east: c.east - shown.east, north: c.north - shown.north });
  const roofs = document.roofs.map((roof) => roofPlaced(roof, stepped));
  // What stands on and round the roofs lies in the roofs' places: it goes back with them.
  const objects = document.objects?.map((object) => ({
    ...object,
    at: stepped(object.at),
    ...(object.outline === undefined ? {} : { outline: object.outline.map(stepped) }),
  }));
  // So do the panels on them, every roof's by the same step, and the steel's places.
  const panels =
    document.panels === undefined
      ? undefined
      : panelsPlaced(document.panels, () => ({ place: stepped, turnDeg: 0 }));
  const steel =
    document.steel === undefined
      ? undefined
      : steelPlaced(document.steel, panels?.rows ?? [], () => ({ place: stepped, turnDeg: 0 }));
  if (
    roofs.some((roof) => roof.corners.some(pastReach)) ||
    ridersPastReach({ objects, panels, steel })
  ) {
    return null;
  }
  // A laid photo and plan lie on the same stretched ground as the roofs: they go back with them.
  const { ownPicture, plan } = document;
  // The rows went with their roofs, not by a hand: their steel stays in step.
  return steelKeptInStep(document, {
    ...document,
    roofs,
    ...(objects === undefined ? {} : { objects }),
    ...(panels === undefined ? {} : { panels }),
    ...(steel === undefined ? {} : { steel }),
    // Each picture's places go back by its own step: a new `shiftBy`, so they are not kept.
    ...(document.shiftBy === undefined
      ? {}
      : {
          // A shift points from the roofs on screen, gone back by `shown`; each picture by its own.
          shiftBy: shiftsStepped(
            document,
            placesShownOf(document),
            (_, place) => ({
              east: stepOf(place).east - shown.east,
              north: stepOf(place).north - shown.north,
            }),
            (place) => document.shiftBy?.[place] !== undefined,
          ),
        }),
    // A thing's shift points from its place on screen, gone back by `shown`; each picture by its own.
    ...(document.objectShiftBy === undefined
      ? {}
      : {
          objectShiftBy: objectShiftsStepped(document, (place) => ({
            east: stepOf(place).east - shown.east,
            north: stepOf(place).north - shown.north,
          })).objectShiftBy,
        }),
    ...(ownPicture == null ? {} : { ownPicture: { ...ownPicture, at: back(ownPicture.at) } }),
    ...(plan == null ? {} : { plan: { ...plan, at: back(plan.at) } }),
  });
}

/**
 * Another site: nothing of the old place stays — its roofs and what they set on the picture, the
 * photo and plan laid on it, the stairs question passed over and the site's answers (the building
 * changed, the map's line-up, the floors), which would else turn the new site's heights off or lay
 * its scan off its roofs. A picked sky, straight-down or bare picture, how flat roofs wear, the
 * design's main panel and its steel frames stay: they are the person's choices, not facts of the
 * place; their own photo was the old place's.
 */
const drawingCleared = (document: StudioDocument): StudioDocument => ({
  ...EMPTY_STUDIO_DOCUMENT,
  picture: document.picture === 'own' ? null : document.picture,
  ...(straightDownShown(document) ? { linesOf: 'straight_down' as const } : {}),
  ...(document.flatRoofs === undefined ? {} : { flatRoofs: document.flatRoofs }),
  ...(document.panels === undefined ? {} : { panels: panelsCleared(document.panels) }),
  ...(document.steel === undefined ? {} : { steel: steelCleared(document.steel) }),
});

/**
 * A design holds something of its place: a roof, a thing, panels, steel, a laid photo or plan, or the
 * site's answers.
 */
const holdsPlace = (document: StudioDocument) =>
  document.roofs.length > 0 ||
  (document.objects?.length ?? 0) > 0 ||
  panelsHoldPlace(document) ||
  steelHoldsPlace(document) ||
  document.ownPicture != null ||
  document.plan != null ||
  document.site !== undefined ||
  document.stairsSkipped === true;

/**
 * The drawings of every design of a site, after its pin moved from `before` to `after`. A first pin
 * or the same pin changes nothing. A fix keeps each roof, laid photo and plan on its house. A move
 * to another site clears all of the old place — once the person agreed (`removeRoofs`) where roofs
 * would go; until then it is `refused`.
 */
export function drawingsAfterPinMove(
  documents: readonly StudioDocument[],
  before: Coordinate | null,
  after: Coordinate,
  removeRoofs: boolean,
): DrawingsAfterPinMove {
  const drawnOn = (document: StudioDocument) => document.roofs.length > 0;
  if (before === null || samePin(before, after) || !documents.some(holdsPlace)) {
    return { kind: 'done', documents: documents.map(() => null) };
  }
  const shift = groundOf(before, after);
  if (Math.hypot(shift.east, shift.north) <= PIN_FIX_REACH_M) {
    const moved = documents.map((d) => (holdsPlace(d) ? drawingMovedBy(d, shift) : null));
    const lost = documents.some((d, i) => drawnOn(d) && moved[i] === null);
    if (!lost) return { kind: 'done', documents: moved };
  }
  // Only roofs are asked about: the rest of the old place means nothing on another site.
  if (!removeRoofs && documents.some(drawnOn)) return { kind: 'refused' };
  return {
    kind: 'done',
    documents: documents.map((d) => (holdsPlace(d) ? drawingCleared(d) : null)),
  };
}
