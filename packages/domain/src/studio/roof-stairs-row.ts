import { compassOf } from './compass';
import type { Roof, StudioDocument } from './document';
import type { RoofFacts } from './roof-levels';
import { edgeLengths } from './roof-shape';
import type { StairsRow } from './roof-sheet-rows';
import { sideBearing } from './roof-slope-way';
import { stairsOf, stairsSidesOf } from './roof-stairs';
import type { RoofsWorked } from './roof-worked';

/** A stair room's Stairs row: its open sides, each by the way it looks, and where the stairs are. */
export function stairsRowOf(
  document: StudioDocument,
  index: number,
  facts: RoofFacts,
  worked: RoofsWorked,
): StairsRow {
  const roof = document.roofs[index] as Roof;
  const stairs = stairsOf(document, worked.edges, facts.clearPathM);
  const lengths = edgeLengths(roof.corners);
  const sides = stairsSidesOf(document, worked.edges, index).map((side) => ({
    side,
    faces: compassOf(sideBearing(roof.corners, side)),
    middleM: (lengths[side] ?? 0) / 2,
  }));
  const on =
    stairs === null
      ? null
      : stairs.roof === index
        ? stairs.side
        : stairs.outside
          ? 'outside'
          : null;
  return { sides, on, byPerson: stairs?.byPerson ?? false };
}
