import type { StudioDocument } from './document';
import type { GroundPoint } from './ground';
import { objectChanged, objectsOf } from './objects-edit';
import {
  OBJECT_ROWS_GAP_MAX_M,
  OBJECT_ROWS_MAX,
  OBJECTS_MAX,
  type ObjectRows,
  objectPartsCount,
  type SiteObject,
} from './site-objects';

/**
 * A thing kept in rows (`T-M05-003`; owner 2026-12-05: "three tanks are one thing"): Rows keeps
 * the count on the thing instead of making copies, so one tap, drag, turn, Size, Copy, Delete and
 * Undo take the whole row. Its width, depth and height are each part's; `at` is the middle of all
 * its parts, which stand along its own sides, turned with it.
 */

/** Rows a person set, kept to whole counts and the gap's ends. */
export function rowsClamped(rows: ObjectRows): ObjectRows {
  const count = (n: number) => Math.max(1, Math.min(OBJECT_ROWS_MAX, Math.round(n)));
  return {
    across: count(rows.across),
    down: count(rows.down),
    gapM: Math.max(0, Math.min(OBJECT_ROWS_GAP_MAX_M, rows.gapM)),
  };
}

/** The whole of a thing's parts, across and along: one part's size alone. */
export function objectSpanOf(
  part: { readonly width: number; readonly depth: number },
  rows: ObjectRows | undefined,
): { readonly width: number; readonly depth: number } {
  if (rows === undefined) return part;
  return {
    width: rows.across * part.width + (rows.across - 1) * rows.gapM,
    depth: rows.down * part.depth + (rows.down - 1) * rows.gapM,
  };
}

/** A step along the thing's own sides, turned with it (clockwise from north). */
function along(at: GroundPoint, turnDeg: number, east: number, north: number): GroundPoint {
  const rad = (-turnDeg * Math.PI) / 180;
  return {
    east: at.east + east * Math.cos(rad) - north * Math.sin(rad),
    north: at.north + east * Math.sin(rad) + north * Math.cos(rad),
  };
}

/**
 * Where each part stands: the first part (Rows' own, the one the person picked) at the north-west
 * end of the rows — across along its width, down along its depth — the middle of all of them at
 * `at`. One thing alone stands at `at`.
 */
export function objectPartsAt(
  at: GroundPoint,
  turnDeg: number,
  part: { readonly width: number; readonly depth: number },
  rows: ObjectRows | undefined,
): GroundPoint[] {
  if (rows === undefined) return [at];
  const stepE = part.width + rows.gapM;
  const stepN = part.depth + rows.gapM;
  const parts: GroundPoint[] = [];
  for (let row = 0; row < rows.down; row += 1) {
    for (let col = 0; col < rows.across; col += 1) {
      const east = (col - (rows.across - 1) / 2) * stepE;
      const north = -(row - (rows.down - 1) / 2) * stepN;
      parts.push(along(at, turnDeg, east, north));
    }
  }
  return parts;
}

/** A stored thing's parts, where they stand on the design. */
export const partsOfObject = (object: SiteObject): GroundPoint[] =>
  objectPartsAt(
    object.at,
    object.turnDeg,
    { width: object.width.metres, depth: object.depth.metres },
    object.rows,
  );

/**
 * The thing with these rows (Rows, frame 12): its first part stays where it stands and the rest
 * line up from it, across (east) and down (south) along its own sides; one across and one down is
 * a thing alone again. Rows' glass copy and its Place are the same thing.
 */
export function objectWithRows(object: SiteObject, asked: ObjectRows): SiteObject {
  const rows = rowsClamped(asked);
  const first = partsOfObject(object)[0] ?? object.at;
  const { rows: _was, ...rest } = object;
  if (rows.across * rows.down === 1) return { ...rest, at: first };
  const size = { width: object.width.metres, depth: object.depth.metres };
  const span = objectSpanOf(size, rows);
  // The middle sits half the span from the first part, across and down.
  const middle = along(
    first,
    object.turnDeg,
    (span.width - size.width) / 2,
    -(span.depth - size.depth) / 2,
  );
  return { ...rest, at: middle, rows };
}

/**
 * Rows kept on a thing (Rows' Place): one Undo step. `null` when the design would pass its cap of
 * parts (`OBJECTS_MAX`).
 */
export function objectRowsKept(
  document: StudioDocument,
  id: string,
  asked: ObjectRows,
): StudioDocument | null {
  const object = objectsOf(document).find((each) => each.id === id);
  if (object === undefined) return document;
  const kept = objectWithRows(object, asked);
  const others = objectsOf(document).reduce(
    (sum, each) => sum + (each.id === id ? 0 : objectPartsCount(each)),
    0,
  );
  if (others + objectPartsCount(kept) > OBJECTS_MAX) return null;
  return objectChanged(document, id, () => kept);
}
