import { type GroundBox, type GroundPoint, ringBox } from './ground';

/**
 * The road view (`T-M05-002`, part i): the map provider's street photo of the house, with the
 * design drawn on it. This file holds what the view is — closed, beside the design, or big — and
 * which photo stands for each side of the house. It asks nothing of the provider: the screen does,
 * and tells the answers here.
 */

/** The four sides a house is seen from. */
export const ROAD_SIDES = ['north', 'east', 'south', 'west'] as const;
export type RoadSide = (typeof ROAD_SIDES)[number];

/** A street photo: the provider's name for it, and where it stands on the site's ground. */
export interface RoadPhoto extends GroundPoint {
  readonly id: string;
}

/** How far from the house's middle the provider is asked for a side's photo. */
export const ROAD_ASK_REACH_M = 25;
/** A photo farther than this from the house's middle shows a street, not the house. */
export const ROAD_PHOTO_REACH_M = 60;

const RADIANS = Math.PI / 180;
const TURN = 360;

/** The bearing from one point of the ground to another, clockwise from north, 0 to 360. */
function bearingDeg(from: GroundPoint, to: GroundPoint): number {
  const deg = Math.atan2(to.east - from.east, to.north - from.north) / RADIANS;
  return (deg + TURN) % TURN;
}

/** The side of the house a photo stands on: a quarter turn each, north the one round 0°. */
export function roadSideOf(house: GroundPoint, photo: GroundPoint): RoadSide {
  const quarter = Math.floor(((bearingDeg(house, photo) + 45) % TURN) / 90);
  return ROAD_SIDES[quarter] as RoadSide;
}

/** Where the provider is asked for each side's photo: out from the house's middle, that way. */
export function roadAskPoints(house: GroundPoint): Readonly<Record<RoadSide, GroundPoint>> {
  const out = ROAD_ASK_REACH_M;
  return {
    north: { east: house.east, north: house.north + out },
    east: { east: house.east + out, north: house.north },
    south: { east: house.east, north: house.north - out },
    west: { east: house.east - out, north: house.north },
  };
}

/**
 * The photo for each side of the house, from every photo the provider gave: the nearest one on
 * that side that sees the house, within reach; `null` where none does. A photo is told by where it
 * stands, never by which ask found it: an ask to the north may answer with a photo to the west.
 */
export function roadPhotosBySide(
  house: GroundPoint,
  photos: readonly RoadPhoto[],
  sees: (photo: RoadPhoto) => boolean,
): Readonly<Record<RoadSide, RoadPhoto | null>> {
  const far = (photo: GroundPoint) =>
    Math.hypot(photo.east - house.east, photo.north - house.north);
  const best: Record<RoadSide, RoadPhoto | null> = {
    north: null,
    east: null,
    south: null,
    west: null,
  };
  const known = new Set<string>();
  for (const photo of [...photos].sort((a, b) => far(a) - far(b))) {
    if (known.has(photo.id)) continue;
    known.add(photo.id);
    if (far(photo) > ROAD_PHOTO_REACH_M) continue;
    const side = roadSideOf(house, photo);
    if (best[side] === null && sees(photo)) best[side] = photo;
  }
  return best;
}

/** The side the road view opens on: the one whose photo stands nearest the house. */
export function roadFirstSide(
  house: GroundPoint,
  sides: Readonly<Record<RoadSide, RoadPhoto | null>>,
): RoadSide | null {
  let first: RoadSide | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const side of ROAD_SIDES) {
    const photo = sides[side];
    if (photo === null) continue;
    const far = Math.hypot(photo.east - house.east, photo.north - house.north);
    if (far < nearest) {
      nearest = far;
      first = side;
    }
  }
  return first;
}

/** Where the search for the house's photos stands. */
export type RoadPhotos =
  | { readonly kind: 'finding' }
  /** The provider holds no photo that sees the house. */
  | { readonly kind: 'none' }
  /** The photos did not come: no network, or the provider refused. */
  | { readonly kind: 'failed' }
  | { readonly kind: 'found'; readonly sides: Readonly<Record<RoadSide, RoadPhoto | null>> };

/**
 * The road view's state. `beside`: the design full, the street photo small beside it. `big`: the
 * street photo full, the design small. The same photo stays through both: one open of the
 * provider's viewer.
 */
export interface RoadView {
  readonly open: 'closed' | 'beside' | 'big';
  readonly photos: RoadPhotos;
  /** The side picked; `null` until the photos are found. */
  readonly side: RoadSide | null;
  /** The line-up sheet is open (the big view only). */
  readonly lining: boolean;
  /** The note that the design is not on the roof yet was put away. */
  readonly noteShut: boolean;
}

export const ROAD_VIEW_START: RoadView = {
  open: 'closed',
  photos: { kind: 'finding' },
  side: null,
  lining: false,
  noteShut: false,
};

export type RoadEvent =
  /** The tool: `big` where the design may not stand beside the photo (its own picture, the grid). */
  | { readonly kind: 'open'; readonly big: boolean }
  | { readonly kind: 'close' }
  | { readonly kind: 'big' }
  | { readonly kind: 'beside' }
  | { readonly kind: 'photos'; readonly photos: RoadPhotos; readonly first: RoadSide | null }
  | { readonly kind: 'side'; readonly side: RoadSide }
  | { readonly kind: 'retry' }
  | { readonly kind: 'line_up' }
  | { readonly kind: 'line_up_done' }
  | { readonly kind: 'shut_note' }
  /** The way back: the sheet, then the big view, then the road view itself. */
  | { readonly kind: 'back'; readonly besideAllowed: boolean };

type On<K extends RoadEvent['kind']> = (
  view: RoadView,
  event: Extract<RoadEvent, { kind: K }>,
) => RoadView;

/** The side kept when the photos come: the one picked while it still has a photo, else the first. */
function sideAfter(view: RoadView, photos: RoadPhotos, first: RoadSide | null): RoadSide | null {
  if (photos.kind !== 'found') return null;
  return view.side !== null && photos.sides[view.side] !== null ? view.side : first;
}

const ON: { readonly [K in RoadEvent['kind']]: On<K> } = {
  // The photos found in this opening of the design are kept: opening again asks nothing new.
  open: (view, event) =>
    view.open === 'closed' ? { ...view, open: event.big ? 'big' : 'beside', lining: false } : view,
  close: (view) => (view.open === 'closed' ? view : { ...view, open: 'closed', lining: false }),
  big: (view) => (view.open === 'beside' ? { ...view, open: 'big' } : view),
  beside: (view) => (view.open === 'big' ? { ...view, open: 'beside', lining: false } : view),
  photos: (view, event) => ({
    ...view,
    photos: event.photos,
    side: sideAfter(view, event.photos, event.first),
  }),
  side: (view, event) => {
    if (view.photos.kind !== 'found' || view.photos.sides[event.side] === null) return view;
    return view.side === event.side ? view : { ...view, side: event.side };
  },
  retry: (view) =>
    view.photos.kind === 'failed' ? { ...view, photos: { kind: 'finding' } } : view,
  line_up: (view) =>
    view.open === 'big' && view.photos.kind === 'found' && !view.lining
      ? { ...view, lining: true }
      : view,
  line_up_done: (view) => (view.lining ? { ...view, lining: false, noteShut: true } : view),
  shut_note: (view) => (view.noteShut ? view : { ...view, noteShut: true }),
  back: (view, event) => {
    if (view.lining) return { ...view, lining: false };
    if (view.open === 'big' && event.besideAllowed) return { ...view, open: 'beside' };
    return view.open === 'closed' ? view : { ...view, open: 'closed' };
  },
};

/** The road view after one event; the same object when the event changes nothing. */
export function roadViewAfter(view: RoadView, event: RoadEvent): RoadView {
  return (ON[event.kind] as On<typeof event.kind>)(view, event as never);
}

/** The photo the road view shows now; `null` until one is found. */
export function roadPhotoShown(view: RoadView): RoadPhoto | null {
  if (view.photos.kind !== 'found' || view.side === null) return null;
  return view.photos.sides[view.side];
}

/** The one note the road view says, for the foot's bar; `null` for none. */
export type RoadNote = 'not_lined_up' | 'view_only' | 'no_height_data' | 'own_picture' | null;

/**
 * What the road view says in the big view: first that the design is not on the roof yet (an editor,
 * a house with no line-up, until the note is put away or the line-up is done); a reader is told
 * who lines it up; then what the photo cannot do here.
 */
export function roadNoteOf(facts: {
  readonly view: RoadView;
  readonly editor: boolean;
  readonly linedUp: boolean;
  /** The house has height data: the design sits right without a line-up. */
  readonly heightData: boolean;
  /** The design may not stand beside the photo. */
  readonly bigOnly: boolean;
}): RoadNote {
  const { view } = facts;
  if (view.open !== 'big' || view.lining || view.photos.kind !== 'found') return null;
  if (view.noteShut) return null;
  if (!facts.linedUp && facts.editor) return 'not_lined_up';
  if (!facts.editor) return 'view_only';
  if (facts.bigOnly) return 'own_picture';
  return facts.heightData ? null : 'no_height_data';
}

/**
 * Where the design draws a photo's spot: a photo stands at a true place, and the picture shown draws
 * the house `shift` away from its true place (`roadDrawnShift`), so the spot is drawn that far back.
 */
export function roadDrawnAt(photo: GroundPoint, shift: GroundPoint): GroundPoint {
  return { east: photo.east - shift.east, north: photo.north - shift.north };
}

/**
 * The ground a frame holds to show the house and the street photo's camera together (board frame
 * 20): every roof's corner and the photo's spot, at their true places, drawn `shift` back as the
 * design draws them. `null` with no roof.
 */
export function roadSightBox(
  rings: readonly (readonly GroundPoint[])[],
  photo: GroundPoint,
  shift: GroundPoint,
): GroundBox | null {
  const corners = rings.flat();
  if (corners.length === 0) return null;
  return ringBox([...corners, photo].map((at) => roadDrawnAt(at, shift)));
}
