import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { roofMovesOf } from './objects-ride';
import { sizedMoveOn } from './panels-ride';
import type { StudioSteel } from './steel';
import { steelPlaced } from './steel-places';

/**
 * The steel follows its roof (`T-M05-005`), as the panels do (`panels-ride.ts`): a roof moved or
 * turned whole takes the places of its floors, walkways and pergolas with it, and turns the way its
 * beams run and its floor falls; a roof that grows with its picture stretches them, and the lengths
 * measured on it with them. What names a row, a roof or a frame that is gone is dropped by the next
 * change (`steelTidied`), never by a read.
 */

const rowsOf = (document: StudioDocument) => document.panels?.rows ?? [];

/**
 * The design after a change, its steel gone with each roof that moved whole, after the panels
 * (`withRiders`). A change that placed the steel itself is left as it is.
 */
export function steelRiding(before: StudioDocument, after: StudioDocument): StudioDocument {
  const { steel } = after;
  if (steel === undefined || steel !== before.steel || before.roofs === after.roofs) return after;
  const moves = roofMovesOf(before, after);
  if (moves.size === 0) return after;
  return { ...after, steel: steelPlaced(steel, rowsOf(after), (id) => moves.get(id)) };
}

/** The design with the steel places of `roofs` stretched with them (a first true length). */
export function steelSizedWith(
  document: StudioDocument,
  roofs: ReadonlySet<string>,
  scaled: (point: GroundPoint) => GroundPoint,
): StudioDocument {
  const { steel } = document;
  if (steel === undefined || roofs.size === 0) return document;
  return { ...document, steel: steelPlaced(steel, rowsOf(document), sizedMoveOn(roofs, scaled)) };
}

/**
 * Whether the steel holds anything of its place, how often people come there among it: a site moved
 * away clears it then.
 */
export function steelHoldsPlace({ steel }: StudioDocument): boolean {
  if (steel === undefined) return false;
  const { rows, floors, walks, pergolas = [], land, use } = steel;
  return (
    land !== undefined ||
    use !== undefined ||
    [rows, floors, walks, pergolas].some((items) => items.length > 0)
  );
}

/**
 * What a design keeps of its steel on another site: its frames, the person's own choice. Its rows,
 * floors, walkways and pergolas, the land and how often people come there were facts of the old
 * place.
 */
export const steelCleared = ({ maker, frames }: StudioSteel): StudioSteel => ({
  maker,
  frames,
  rows: [],
  floors: [],
  walks: [],
});
