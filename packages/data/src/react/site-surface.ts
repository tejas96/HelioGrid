import type { SiteDataWire } from '@heliogrid/contracts';
import {
  type CalendarDay,
  type Coordinate,
  type GroundPoint,
  type HeightGrid,
  objectsAtPlaces,
  type Roof,
  type RoofDayShade,
  type RoofFacts,
  roofMiddle,
  type SiteLineUp,
  type SkylineAngles,
  type StudioDocument,
  type SunChart,
  siteTimeZoneOf,
} from '@heliogrid/domain';
import {
  chartEyeOf,
  cutsSparingBuildings,
  objectShadeOf,
  roofDayShadeOf,
  roofGroundsOf,
  roofSceneOf,
  roofShadeEyesOf,
  roofSkylinesOf,
  roofsWorked,
  type SiteGrids,
  type SunBlockers,
  siteBlockersOf,
  sunChartOf,
} from '@heliogrid/domain/studio-kernel';
import type { GroundSpan, HeightLayer } from './site-layer';
import type { SunRoofs } from './use-site-sunlight';

const spanOf = (grid: HeightGrid): GroundSpan => ({
  west: grid.west,
  south: grid.south,
  east: grid.west + grid.cols * grid.stepM,
  north: grid.south + grid.rows * grid.stepM,
});

/** Every area's two grids, read back from the wire; a grid that does not read is left out. */
export function heightLayersOf(grids: SiteGrids): readonly HeightLayer[] {
  return grids.areas.flatMap(({ grid, surround }) => [
    { grid: surround, span: spanOf(surround), fadeEdge: true, skip: spanOf(grid) },
    { grid, span: spanOf(grid), fadeEdge: false, skip: null },
  ]);
}

/**
 * The sun chart for roof `roof` (board G10): from its eye over the roof as drawn, on the site's
 * shade model; `null` where the roof has no deck the map reaches.
 */
export function sunChartFor(
  blockers: SunBlockers,
  roof: number,
  corners: readonly GroundPoint[],
  data: SiteDataWire,
  pin: Coordinate,
): SunChart | null {
  const eye = chartEyeOf(blockers, roof, corners, roofMiddle(corners));
  if (eye === null) return null;
  return sunChartOf({
    blockers,
    eye,
    place: pin,
    timeZone: siteTimeZoneOf(data.timeZone, pin.longitude),
    nowMs: Date.now(),
  });
}

/**
 * What roof `roof` sees from each of its eyes — a panel's height over its deck, spread over the
 * whole roof — on the site's shade model; none where the roof has no deck the map reaches.
 */
export function roofSkylinesFor(
  blockers: SunBlockers,
  roof: number,
  corners: readonly GroundPoint[],
): readonly SkylineAngles[] {
  return roofSkylinesOf(blockers, roofShadeEyesOf(blockers, roof, corners));
}

/**
 * A roof's shade on one day of the site's calendar, read over the whole roof (the time strip's
 * shade line): when some part of it is in shade and when all of it is, by the one shade model.
 */
export function roofShadeFor(
  skylines: readonly SkylineAngles[],
  data: SiteDataWire,
  pin: Coordinate,
  on: CalendarDay,
): RoofDayShade {
  const timeZone = siteTimeZoneOf(data.timeZone, pin.longitude);
  return roofDayShadeOf({ skylines, place: pin, timeZone, on });
}

/**
 * The drawn roofs at their Straight-down places as the shade model reads them, each on its
 * building's ground on the scan (G1); `null` with none.
 */
export function sunRoofsAt(
  document: StudioDocument | null,
  straightRoofs: readonly Roof[] | null,
  facts: RoofFacts,
  latitude: number,
  lineUp: SiteLineUp | null,
  grids: SiteGrids | null = null,
): SunRoofs | null {
  if (document === null || straightRoofs === null) return null;
  const straight = { ...document, roofs: [...straightRoofs] };
  const grounds = grids === null ? [] : roofGroundsOf(straightRoofs, grids, lineUp ?? undefined);
  const scene = roofSceneOf(straight, facts, roofsWorked(straight, facts, latitude), grounds);
  const roofs = straightRoofs.map(({ id, corners }) => ({ id, corners }));
  // The things join the one shade model: hand-added ones and found crowns cast, found crowns and
  // found ones turned off cut the scan,
  // each on its roof at the roof's straight-down place.
  const things = objectShadeOf(objectsAtPlaces(document, straight, facts), scene);
  return {
    roofs,
    scene: { ...scene, prisms: [...scene.prisms, ...things.prisms] },
    lineUp: lineUp ?? { east: 0, north: 0, lift: 0 },
    cuts: cutsSparingBuildings(
      things.cuts,
      grids?.buildings ?? [],
      lineUp ?? { east: 0, north: 0, lift: 0 },
    ),
  };
}

/** The site's shade model over the site data and the drawn roofs; `null` without either. */
export function blockersAt(
  data: SiteDataWire | null,
  grids: SiteGrids | null,
  drawn: SunRoofs | null,
): SunBlockers | null {
  if (data === null || grids === null || drawn === null) return null;
  return siteBlockersOf(grids.areas, { ...drawn, far: data.farHorizon, skyShare: data.skyShare });
}
