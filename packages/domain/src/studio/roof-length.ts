import {
  lengthHeld,
  PICTURE_SCALE_MAX,
  PICTURE_SCALE_MIN,
  type PictureChoice,
  type Roof,
  type RoofEdgeTrust,
  type SetEdgeTrust,
  type StudioDocument,
} from './document';
import type { GroundPoint } from './ground';
import { PICTURE_METRES_PER_UNIT_MAX, PICTURE_METRES_PER_UNIT_MIN } from './own-picture';
import { placesShownOf, shiftsStepped } from './picture-places';
import { type EditResult, faultOf, roofAt, withRoof } from './roof-check';
import { SQUARE_EXACT_DEGREES } from './roof-draw';
import { roofPlaced } from './roof-move';
import { between, CORNER_GAP_M, cornerAfter, cornerAngle, edgeLengths } from './roof-shape';

/**
 * A roof edge's true length (`T-M05-002`, part b): the first on a roof traced on the picture sizes
 * the picture and every roof traced on it; any other fixes only its own edge, and never changes a
 * length a person set.
 */

/** A true length may be no shorter than the gap between two corners, and no longer than 999 m. */
export const LENGTH_MIN_M = CORNER_GAP_M;
export const LENGTH_MAX_M = 999;
/** A typed length this far off the traced one asks once before it is used. */
export const LENGTH_ASK_SHARE = 0.25;
/** Two lengths within a millimetre are one: a typed length "holds" within it. */
const HOLD_M = 1e-3;

/**
 * A roof traced on a picture: only its lengths size the picture. A roof typed, or drawn on the bare
 * grid, is in true metres already, and never stretches.
 */
export function onPicture(roof: Roof): boolean {
  return roof.tracedOn !== 'none';
}

/**
 * Whether a picture keeps an unsized scale and no length of a roof traced on it is typed or
 * measured yet: the next one set on such a roof sizes the picture and every roof traced on it. A
 * picture once sized stays sized, though the length that sized it is split or deleted away. The sky
 * picture is unsized at its own scale; a picture of the company's own while its size is our guess
 * (`T-M05-002d`) — a drone map's own scale is true, and never sized again.
 */
export function lengthIsFirst(document: StudioDocument, on: PictureChoice = 'sky'): boolean {
  const unsized =
    on === 'sky'
      ? document.pictureScale === 1
      : on === 'own' && document.ownPicture?.scaleFrom === 'guess';
  return (
    unsized &&
    document.roofs
      .filter((roof) => onPicture(roof) && roof.tracedOn === on)
      // A plan's length came with the plan: it never sized the picture, so it leaves it unsized.
      .every((roof) => roof.edges.every((trust) => trust === 'traced' || trust === 'plan'))
  );
}

/**
 * Whether a length set on this roof now would size its picture: a picture roof, the first, and on
 * the picture it was traced on, showing. The straight-down picture is in true metres; on any other
 * picture the roof stands where that picture has it, so a length there sizes nothing.
 */
export function lengthSizesPicture(document: StudioDocument, roofIndex: number): boolean {
  const roof = document.roofs[roofIndex];
  if (roof === undefined || placesShownOf(document) !== roof.tracedOn) return false;
  return onPicture(roof) && lengthIsFirst(document, roof.tracedOn);
}

/** Whether a typed length is far enough off the traced one to ask once before it is used. */
export function lengthAsks(traced: number, typed: number): boolean {
  return traced > 0 && Math.abs(typed / traced - 1) > LENGTH_ASK_SHARE + 1e-9;
}

function scaledAboutPin(point: GroundPoint, k: number): GroundPoint {
  return { east: point.east * k, north: point.north * k };
}

/** Which end of an edge takes a new length: both from the middle, or one end while the other stays. */
const LENGTH_WAYS = [
  { start: -0.5, end: 0.5 },
  { start: 0, end: 1 },
  { start: -1, end: 0 },
] as const;

/**
 * The corners after edge `edge` takes `metres`, one way: each end that moves slides along the edge,
 * and at a square corner the neighbour edge slides with it, so a square corner stays square.
 */
function stretched(
  corners: readonly GroundPoint[],
  edge: number,
  metres: number,
  way: (typeof LENGTH_WAYS)[number],
): GroundPoint[] {
  const count = corners.length;
  const start = corners[edge] as GroundPoint;
  const end = cornerAfter(corners, edge);
  const reach = between(start, end);
  const change = metres - reach;
  const unit = { east: (end.east - start.east) / reach, north: (end.north - start.north) / reach };
  const shift = new Map<number, number>();
  const push = (corner: number, by: number) => {
    if (by === 0) return;
    shift.set(corner, (shift.get(corner) ?? 0) + by);
  };
  const ends = [
    { corner: edge, by: way.start * change, neighbour: (edge - 1 + count) % count },
    { corner: (edge + 1) % count, by: way.end * change, neighbour: (edge + 2) % count },
  ];
  for (const { corner, by, neighbour } of ends) {
    push(corner, by);
    if (by !== 0 && Math.abs(cornerAngle(corners, corner) - 90) <= SQUARE_EXACT_DEGREES) {
      push(neighbour, by);
    }
  }
  return corners.map((corner, i) => {
    const by = shift.get(i) ?? 0;
    return { east: corner.east + unit.east * by, north: corner.north + unit.north * by };
  });
}

/**
 * The picture stretched `k` times about the pin: the sky picture's scale, or a picture of the
 * company's own — its size and its place — now sized by a person. `null` past five times either way.
 */
function pictureSized(
  document: StudioDocument,
  on: PictureChoice,
  k: number,
): StudioDocument | null {
  if (on !== 'own' || document.ownPicture == null) {
    const pictureScale = document.pictureScale * k;
    const inRange = pictureScale >= PICTURE_SCALE_MIN && pictureScale <= PICTURE_SCALE_MAX;
    return inRange ? { ...document, pictureScale } : null;
  }
  const own = document.ownPicture;
  const metresPerUnit = own.metresPerUnit * k;
  if (k < PICTURE_SCALE_MIN || k > PICTURE_SCALE_MAX) return null;
  if (metresPerUnit < PICTURE_METRES_PER_UNIT_MIN || metresPerUnit > PICTURE_METRES_PER_UNIT_MAX)
    return null;
  return {
    ...document,
    ownPicture: { ...own, at: scaledAboutPin(own.at, k), metresPerUnit, scaleFrom: 'person' },
  };
}

const toCm = (metres: number) => Math.round(metres * 100) / 100;
/** A moved end's choices: the centimetre it rounds to first, then the eight round it. */
const NUDGES_M = [0, -0.01, 0.01];

/**
 * The roof's corners kept to the centimetre, as the wire keeps them (E032), so a length set reads
 * as set after a save and a load: each moved end of the set edge takes, of the centimetres round
 * it, the one that keeps the edge closest to its length.
 */
function edgeToCentimetre(
  before: readonly GroundPoint[],
  corners: readonly GroundPoint[],
  edge: number,
  metres: number,
): GroundPoint[] {
  const rounded = corners.map((c) => ({ east: toCm(c.east), north: toCm(c.north) }));
  const moved = [edge, (edge + 1) % corners.length].filter(
    (i) => before[i]?.east !== corners[i]?.east || before[i]?.north !== corners[i]?.north,
  );
  let options: GroundPoint[][] = [rounded];
  for (const i of moved) {
    const at = rounded[i] as GroundPoint;
    options = options.flatMap((option) =>
      NUDGES_M.flatMap((east) =>
        NUDGES_M.map((north) =>
          option.map((c, k) =>
            k === i ? { east: toCm(at.east + east), north: toCm(at.north + north) } : c,
          ),
        ),
      ),
    );
  }
  const off = (option: readonly GroundPoint[]) =>
    Math.abs(between(option[edge] as GroundPoint, cornerAfter(option, edge)) - metres);
  // The first of the closest: no nudge where none is needed.
  return options.reduce((best, option) => (off(option) < off(best) - 1e-9 ? option : best));
}

/**
 * The first true length: every corner of every roof, and the picture, stretched `k` times about
 * the pin; refused when the picture would stretch past five times or shrink past a fifth.
 */
function firstLengthSet(
  document: StudioDocument,
  roofIndex: number,
  edges: readonly RoofEdgeTrust[],
  set: { readonly edge: number; readonly metres: number; readonly k: number },
): EditResult {
  const { k } = set;
  const on = roofAt(document, roofIndex).tracedOn;
  const sized = pictureSized(document, on, k);
  if (sized === null) return { kind: 'refused', refusal: 'scale_out_of_range' };
  // Only the roofs traced on that picture stretch with it: a typed or grid roof is in true metres.
  const roofs = document.roofs.map((r, i) => {
    const placed = r.tracedOn === on ? roofPlaced(r, (corner) => scaledAboutPin(corner, k)) : r;
    if (i !== roofIndex) return placed;
    const corners = edgeToCentimetre(r.corners, placed.corners, set.edge, set.metres);
    return { ...placed, corners, edges };
  });
  // A roof stretched about the pin moves on the picture sized alone: on every other opened
  // picture its first corner keeps its place.
  const steps = new Map(
    document.roofs.flatMap((was, i) => {
      const from = was.corners[0];
      const to = roofs[i]?.corners[0];
      if (from === undefined || to === undefined) return [];
      return [[was.id, { east: to.east - from.east, north: to.north - from.north }] as const];
    }),
  );
  const stretched = { ...sized, roofs };
  const scaled =
    sized.shiftBy === undefined
      ? stretched
      : {
          ...stretched,
          shiftBy: shiftsStepped(
            stretched,
            placesShownOf(stretched),
            (roof) => steps.get(roof.id) ?? { east: 0, north: 0 },
            (place) => sized.shiftBy?.[place] !== undefined,
          ),
        };
  // Every roof grows with the picture: each must stay inside the site's reach.
  for (const roof of roofs) {
    const fault = faultOf(roof.corners);
    if (fault !== null) return { kind: 'refused', refusal: fault };
  }
  return { kind: 'done', document: scaled };
}

/**
 * A true length for one edge. The first in a design sizes the picture and every roof on it about the
 * pin. A later one changes only its own edge, from its middle; when that would change a typed or
 * measured length elsewhere, one end stays and the other takes the change; when neither can, it is
 * refused naming the length that blocks.
 */
export function lengthSet(
  document: StudioDocument,
  roofIndex: number,
  edge: number,
  metres: number,
  trust: SetEdgeTrust,
): EditResult {
  if (metres < LENGTH_MIN_M) return { kind: 'refused', refusal: 'too_short' };
  if (metres > LENGTH_MAX_M) return { kind: 'refused', refusal: 'too_long' };
  const roof = roofAt(document, roofIndex);
  const edges = roof.edges.map((t, i) => (i === edge ? trust : t));
  const traced = edgeLengths(roof.corners)[edge] ?? 0;
  if (lengthSizesPicture(document, roofIndex)) {
    return firstLengthSet(document, roofIndex, edges, { edge, metres, k: metres / traced });
  }
  const before = edgeLengths(roof.corners);
  let blocking: number | null = null;
  for (const way of LENGTH_WAYS) {
    const corners = stretched(roof.corners, edge, metres, way);
    const after = edgeLengths(corners);
    const held = roof.edges.findIndex(
      (t, i) =>
        i !== edge && lengthHeld(t) && Math.abs((after[i] ?? 0) - (before[i] ?? 0)) > HOLD_M,
    );
    if (held !== -1) {
      blocking ??= held;
      continue;
    }
    const fault = faultOf(corners);
    if (fault !== null) return { kind: 'refused', refusal: fault };
    const kept = edgeToCentimetre(roof.corners, corners, edge, metres);
    return {
      kind: 'done',
      document: withRoof(document, roofIndex, { ...roof, corners: kept, edges }),
    };
  }
  return { kind: 'refused', refusal: 'held_length', edge: blocking ?? edge };
}
