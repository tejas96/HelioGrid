import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { placesShownOf } from './picture-places';
import { type RoofFacts, roofTopsM } from './roof-levels';
import type { SiteObject } from './site-objects';

/**
 * How far a picture shows a thing off its true place for each metre it stands up (`T-M05-002`,
 * `T-M05-003`): a sky picture is taken from a little off overhead, so a roof's top shows past its
 * walls by its height times this, while the ground shows where it is — the map's line-up already
 * puts the scan on the picture's ground. Each roof's move to its straight-down place is that lean
 * at its top; the lean is the one that fits them all (least squares through the ground). A roof
 * not above the ground says nothing of it; with none, nothing leans.
 */
export function pictureLeanOf(
  moves: readonly { readonly shift: GroundPoint; readonly topM: number }[],
): GroundPoint {
  let heightSquares = 0;
  let east = 0;
  let north = 0;
  for (const { shift, topM } of moves) {
    if (!(topM > 0)) continue;
    heightSquares += topM * topM;
    east += shift.east * topM;
    north += shift.north * topM;
  }
  return heightSquares === 0
    ? { east: 0, north: 0 }
    : { east: east / heightSquares, north: north / heightSquares };
}

/** Where a thing placed on the picture truly stands: moved back by the lean at its top. */
export function leanedBack(lean: GroundPoint, topM: number): GroundPoint {
  return { east: lean.east * topM, north: lean.north * topM };
}

/**
 * The design's things where the shade model reads them, with each roof moved to `moved`'s place of
 * it (its straight-down place): a thing on a roof moves with its roof. A thing a person placed on
 * the ground was placed on the picture shown, so on the sky picture it moves back by the picture's
 * lean at its top — fitted on the main roofs' own moves, each at its height above its ground; a
 * tree placed by its crown stands where the scan has that crown. On any other picture, and for a
 * found thing (the scan's own place), the ground thing stays.
 */
export function objectsAtPlaces(
  document: StudioDocument,
  moved: StudioDocument,
  facts: RoofFacts,
): StudioDocument {
  const tops = roofTopsM(document, facts);
  const moves = document.roofs.flatMap((roof, index) => {
    const from = roof.corners[0];
    const to = moved.roofs.find((each) => each.id === roof.id)?.corners[0];
    if (from === undefined || to === undefined) return [];
    const shift = { east: to.east - from.east, north: to.north - from.north };
    const main = roof.on === undefined && roof.partOf === undefined;
    return [{ id: roof.id, shift, main, topM: tops[index] ?? 0 }];
  });
  const shifts = new Map(moves.map(({ id, shift }) => [id, shift] as const));
  const lean =
    placesShownOf(document) === 'sky'
      ? pictureLeanOf(moves.filter((move) => move.main))
      : { east: 0, north: 0 };
  const shiftOf = (object: SiteObject): GroundPoint | undefined => {
    if (object.on !== undefined) return shifts.get(object.on);
    return object.found === undefined ? leanedBack(lean, object.height.metres) : undefined;
  };
  const objects = (document.objects ?? []).map((object) => {
    const shift = shiftOf(object);
    if (shift === undefined) return object;
    const at = (p: GroundPoint) => ({ east: p.east + shift.east, north: p.north + shift.north });
    return {
      ...object,
      at: at(object.at),
      ...(object.outline === undefined ? {} : { outline: object.outline.map(at) }),
    };
  });
  return { ...moved, objects };
}
