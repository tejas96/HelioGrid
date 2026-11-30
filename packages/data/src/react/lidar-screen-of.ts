import {
  documentOn,
  type GroundPoint,
  type LidarView,
  lidarFootOf,
  lidarHintOf,
  lidarTopFixOf,
  placesShownOf,
  type RoofName,
  type RoofSunlight,
  roofNameOf,
  type SiteLineUp,
  type SiteReads,
  type StudioDocument,
  topTagSpotsOf,
} from '@heliogrid/domain';
import { type buildingsOf, roofMovedSinceOpening } from '@heliogrid/domain/studio-kernel';
import type { lidarPicksOf } from './lidar-picks';
import type { LidarScreen } from './lidar-view';

/** A roof's share of the day in sun, the mean of its cells; `null` until its sunlight comes. */
export function shareOf(sunlight: RoofSunlight | undefined): number | null {
  if (sunlight === undefined || sunlight.cells.length === 0) return null;
  return sunlight.cells.reduce((sum, cell) => sum + cell.share, 0) / sunlight.cells.length;
}

/** What LiDAR's screen is built from: the design, the scan, the picks and what a hand holds. */
export interface LidarScreenFacts {
  readonly view: LidarView;
  readonly scan: LidarScreen['scan'];
  readonly mesh: LidarScreen['mesh'];
  readonly photo: LidarScreen['photo'];
  readonly editable: boolean;
  readonly document: StudioDocument | null;
  readonly buildings: ReturnType<typeof buildingsOf>;
  readonly heights: readonly { readonly metres: number }[];
  readonly picks: ReturnType<typeof lidarPicksOf>;
  readonly opening: StudioDocument | null;
  readonly topView: boolean;
  readonly straightDown: boolean;
  readonly siteLineUp: SiteLineUp;
  readonly reads: SiteReads | null;
  readonly sunlight: Readonly<Record<string, RoofSunlight>> | null;
  readonly drag: GroundPoint | null;
  readonly holding: boolean;
  readonly onScan: boolean;
  readonly movedM: number | null;
  readonly mapDrag: SiteLineUp | null;
}

/** LiDAR's screen but its moves, from what it is built from alone: the same facts, the same screen. */
export function lidarScreenOf(at: LidarScreenFacts): Omit<LidarScreen, 'moves'> {
  const { view, editable, document, buildings, picks, opening } = at;
  const { picked, offBuildings } = picks;
  const roofs = document?.roofs ?? [];
  const heightOf = (index: number) => at.heights[index]?.metres ?? 0;
  const nameOf = (index: number): RoofName =>
    (document === null ? null : roofNameOf(document, index)) ?? { kind: 'roof', number: index + 1 };
  const lineUp = at.mapDrag ?? at.siteLineUp;
  const moment = {
    view,
    scanIn: at.scan === 'in',
    canEdit: editable,
    picked: picked.length,
    draggedM: at.drag === null ? null : Math.hypot(at.drag.east, at.drag.north),
    holding: at.holding,
    onScan: at.onScan,
    movedM: at.movedM,
    offSpot: offBuildings.length > 0,
  };
  const reads = at.reads?.roofs ?? {};
  const scanHere = (index: number) => {
    const read = reads[roofs[index]?.id ?? ''];
    return read?.kind === 'roof' ? read.heightM : null;
  };
  const sunOf = (index: number) => shareOf(at.sunlight?.[roofs[index]?.id ?? '']);
  const cardIndex = !editable && view.move !== null ? (picked[0] ?? null) : null;
  return {
    view,
    scan: at.scan,
    mesh: at.mesh,
    lineUp,
    photo: at.photo,
    canEdit: editable,
    buildings: buildings.map((b) => ({
      roofs: b.roofs,
      names: b.roofs.map(nameOf),
      picked: b.members.every((i) => picked.includes(i)),
    })),
    picked,
    heightRoof: picks.heightRoof,
    status: picks.status,
    canMatch: picks.canMatch,
    changed: picked.some((i) => {
      const roof = roofs[i];
      if (roof === undefined || opening === null || document === null) return false;
      return roofMovedSinceOpening(roof, documentOn(opening, placesShownOf(document)));
    }),
    hint: lidarHintOf(moment),
    topFix: lidarTopFixOf({
      topView: at.topView,
      straightDown: at.straightDown,
      offSpot: offBuildings.length > 0,
      canEdit: editable,
      footShut: view.footShut,
    }),
    foot: lidarFootOf(moment),
    // Each pin on its roof's own open top: a stair room standing on a roof carries its own.
    pins: buildings.flatMap((b) => {
      const spots = topTagSpotsOf(b.members.map((index) => roofs[index]?.corners ?? []));
      return b.members.map((index, spot) => ({
        index,
        spot: spots[spot] ?? { east: 0, north: 0 },
        share: sunOf(index),
        picked: picked.includes(index),
      }));
    }),
    card:
      cardIndex === null
        ? null
        : {
            index: cardIndex,
            name: nameOf(cardIndex),
            heightM: heightOf(cardIndex),
            scanM: scanHere(cardIndex),
            share: sunOf(cardIndex),
          },
  };
}
