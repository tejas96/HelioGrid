import {
  type GroundPoint,
  ROAD_CAMERA_OVER_STREET_M,
  ROAD_SIDES,
  type RoadEvent,
  type RoadHouse,
  type RoofScene,
  roadFirstSide,
  roadHeadingTo,
  roadPhotosBySide,
  roadPitchTo,
  roofShiftOn,
  type SiteLineUp,
  type StudioDocument,
} from '@heliogrid/domain';
import {
  type HeightGrid,
  roadSees,
  roofEdgePoints,
  type SkylineGround,
  streetLevelAt,
} from '@heliogrid/domain/studio-kernel';
import type { RoadPhotoFound, RoadRoofEdge } from './road-screen-view';

/** What the road view reads off the design and the height map (`use-road-view.ts`). */

/** Every roof's top edge at its true place: a flat roof's parapet top, a sloped roof's low edge. */
export function roadEdgesOf(document: StudioDocument, scene: RoofScene): readonly RoadRoofEdge[] {
  const edges: RoadRoofEdge[] = [];
  for (const prism of scene.prisms) {
    if (prism.part !== 'body') continue;
    const roof = document.roofs[prism.roof];
    if (roof === undefined) continue;
    // The roofs lie where they were drawn on the picture shown; their true places are the
    // straight-down picture's, which the height map and the street photo share.
    const by = roofShiftOn(document, roof, 'straight_down');
    const parapet = scene.prisms
      .filter((part) => part.roof === prism.roof && part.part === 'parapet')
      .map((part) => part.topM);
    const eave = scene.levels[prism.roof]?.topM ?? prism.topM;
    edges.push({
      ring: prism.outer.map((at) => ({ east: at.east + by.east, north: at.north + by.north })),
      topM: prism.top === 'roof' ? Math.max(prism.topM, ...parapet) : eave,
    });
  }
  return edges;
}

const NO_SHIFT: GroundPoint = { east: 0, north: 0 };

/**
 * How far the house's true place lies from where it is drawn on the picture shown: a street photo
 * stands at a true place, and its mark on the design is drawn that far back.
 */
export function roadDrawnShift(document: StudioDocument | null): GroundPoint {
  const roof = document?.roofs[0];
  if (document === null || roof === undefined) return NO_SHIFT;
  return roofShiftOn(document, roof, 'straight_down');
}

/** The site's pin: the origin of the site's ground. */
const PIN_HOUSE: RoadHouse = [[{ east: 0, north: 0 }]];

/**
 * The house as the photo search reads it: each roof's outline, at its true place. Before a roof is
 * drawn, the site's pin alone: a person may look at the house first.
 */
export function roadHouseOf(edges: readonly RoadRoofEdge[]): RoadHouse {
  return edges.length === 0 ? PIN_HOUSE : edges.map((edge) => edge.ring);
}

/**
 * Where the viewer first looks from a photo: at the house's middle, and up at the roofs' top edge,
 * seen from the lens over the street to the roofs' nearest corner. Before a roof stands, level at
 * the site's pin: there is no top edge to look up at. `null` with no photo.
 */
export function roadAimOf(
  photo: GroundPoint | null,
  house: GroundPoint | null,
  edges: readonly RoadRoofEdge[],
  streetM: number,
): { readonly headingDeg: number; readonly pitchDeg: number } | null {
  if (photo === null || house === null) return null;
  const headingDeg = roadHeadingTo(photo, house);
  if (edges.length === 0) return { headingDeg, pitchDeg: 0 };
  const far = (at: GroundPoint) => Math.hypot(at.east - photo.east, at.north - photo.north);
  const nearest = Math.min(...edges.flatMap((edge) => edge.ring.map(far)));
  const top = Math.max(...edges.map((edge) => edge.topM));
  const overLens = top - (streetM + ROAD_CAMERA_OVER_STREET_M);
  return { headingDeg, pitchDeg: roadPitchTo(overLens, nearest) };
}

/** The height map as the sight test reads it: the sharp grids first, then their surrounds. */
export function roadGroundOf(
  grids: {
    readonly areas: readonly { readonly grid: HeightGrid; readonly surround: HeightGrid }[];
  } | null,
): SkylineGround | null {
  if (grids === null || grids.areas.length === 0) return null;
  const layers = [...grids.areas.map((a) => a.grid), ...grids.areas.map((a) => a.surround)];
  let topM = 0;
  for (const layer of layers) {
    for (const height of layer.heights) if (height > topM) topM = height;
  }
  return { layers, topM };
}

/**
 * The photo for each side, from every photo the provider found round the house as it is now: the
 * roofs, or the site's pin before one stands (`roadHouseOf`). It asks the provider nothing.
 */
export function roadPhotosFound(input: {
  readonly photos: readonly RoadPhotoFound[];
  readonly roofs: RoadHouse;
  readonly edges: readonly RoadRoofEdge[];
  readonly ground: SkylineGround | null;
  /** How far the height map is moved onto the picture. */
  readonly mapShift: SiteLineUp;
  readonly toGround: (point: RoadPhotoFound) => GroundPoint;
}): Extract<RoadEvent, { kind: 'photos' }> {
  const { roofs, ground, mapShift, toGround } = input;
  const onGround = input.photos.map((photo) => ({ id: photo.id, ...toGround(photo) }));
  // The height map lies where its own line-up moved it: it is read at the design's place less that.
  const onMap = <P extends GroundPoint>(at: P): P => ({
    ...at,
    east: at.east - mapShift.east,
    north: at.north - mapShift.north,
  });
  const edge = input.edges.flatMap((roof) =>
    roofEdgePoints(roof.ring.map(onMap), roof.topM - mapShift.lift),
  );
  const sides = roadPhotosBySide(roofs, onGround, (photo) => {
    const at = onMap(photo);
    const height = streetLevelAt(ground, at) + ROAD_CAMERA_OVER_STREET_M;
    return roadSees(ground, { ...at, height }, edge);
  });
  const any = ROAD_SIDES.some((side) => sides[side] !== null);
  return {
    kind: 'photos',
    photos: any ? { kind: 'found', sides } : { kind: 'none' },
    first: roadFirstSide(roofs, sides),
  };
}
