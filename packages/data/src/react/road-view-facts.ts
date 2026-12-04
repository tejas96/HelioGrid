import {
  type GroundPoint,
  ROAD_CAMERA_OVER_STREET_M,
  type RoofScene,
  roadHeadingTo,
  roadPitchTo,
  roofShiftOn,
  type StudioDocument,
} from '@heliogrid/domain';
import type { HeightGrid, SkylineGround } from '@heliogrid/domain/studio-kernel';
import type { RoadRoofEdge } from './road-screen-view';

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

/** The middle of the roofs' corners. */
export function roadHouseOf(edges: readonly RoadRoofEdge[]): GroundPoint | null {
  const corners = edges.flatMap((edge) => edge.ring);
  if (corners.length === 0) return null;
  return {
    east: corners.reduce((sum, at) => sum + at.east, 0) / corners.length,
    north: corners.reduce((sum, at) => sum + at.north, 0) / corners.length,
  };
}

/**
 * Where the viewer first looks from a photo: at the house's middle, and up at the roofs' top edge,
 * seen from the lens over the street to the roofs' nearest corner. `null` with no photo or no roof.
 */
export function roadAimOf(
  photo: GroundPoint | null,
  house: GroundPoint | null,
  edges: readonly RoadRoofEdge[],
  streetM: number,
): { readonly headingDeg: number; readonly pitchDeg: number } | null {
  if (photo === null || house === null) return null;
  const far = (at: GroundPoint) => Math.hypot(at.east - photo.east, at.north - photo.north);
  const nearest = Math.min(...edges.flatMap((edge) => edge.ring.map(far)));
  const top = Math.max(...edges.map((edge) => edge.topM));
  const overLens = top - (streetM + ROAD_CAMERA_OVER_STREET_M);
  return { headingDeg: roadHeadingTo(photo, house), pitchDeg: roadPitchTo(overLens, nearest) };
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
