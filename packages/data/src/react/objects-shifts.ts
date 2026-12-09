import {
  type GroundPoint,
  groundGuessOn,
  groundShiftsOn,
  NO_SHIFT,
  objectsOf,
  type PicturePlace,
  placesShownOf,
  type Roof,
  type RoofFacts,
  type StudioDocument,
} from '@heliogrid/domain';

/**
 * Where a thing on the ground shows on screen off its place in the design: by id, else by height;
 * and the picture it shows on, where the design's is another (`null` where it is the same).
 */
export type GroundShift = ((id: string | null, heightM: number) => GroundPoint) & {
  readonly place: PicturePlace | null;
};

/** The picture on screen is the design's: a thing on the ground shows at its place. */
export const GROUND_IN_PLACE: GroundShift = Object.assign(() => NO_SHIFT, { place: null });

/**
 * Where a thing on the ground shows when the screen shows another picture than the design's — LiDAR
 * draws Straight-down: a thing a person put there at its place on that picture, a new one where the
 * roofs say that picture lies, a found one at the scan's place, which it keeps on every picture.
 */
export function groundShiftOf(
  document: StudioDocument | null,
  place: PicturePlace | null,
  facts: RoofFacts,
): GroundShift {
  if (document === null || place === null || place === placesShownOf(document)) {
    return GROUND_IN_PLACE;
  }
  const kept = groundShiftsOn(document, place, facts);
  const found = new Set(
    objectsOf(document).flatMap((object) => (object.found === undefined ? [] : [object.id])),
  );
  const guess = groundGuessOn(document, place, facts);
  const shift = (id: string | null, heightM: number) => {
    if (id !== null && found.has(id)) return NO_SHIFT;
    return (id === null ? undefined : kept.get(id)) ?? guess(heightM);
  };
  return Object.assign(shift, { place });
}

/**
 * The shift of a thing on screen from its place in the document: its roof's on a roof; on the
 * ground, the ground's by its id and height (`groundShiftOf`).
 */
export function shiftsOf(
  document: StudioDocument,
  shown: readonly Roof[],
  ground: GroundShift = GROUND_IN_PLACE,
) {
  const there = new Map(shown.map((roof) => [roof.id, roof.corners[0]]));
  return (
    roofId: string | null | undefined,
    id: string | null = null,
    heightM = 0,
  ): GroundPoint => {
    if (roofId === null || roofId === undefined) return ground(id, heightM);
    const own = document.roofs.find((roof) => roof.id === roofId)?.corners[0];
    const seen = there.get(roofId);
    if (own === undefined || seen === undefined) return NO_SHIFT;
    return { east: seen.east - own.east, north: seen.north - own.north };
  };
}
