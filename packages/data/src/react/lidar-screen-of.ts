import {
  type GroundPoint,
  type LidarView,
  lidarFootOf,
  lidarHintOf,
  type RoofSunlight,
  type SiteLineUp,
  type StudioDocument,
  topTagSpotsOf,
} from '@heliogrid/domain';
import type { buildingsOf } from '@heliogrid/domain/studio-kernel';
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
  readonly picks: ReturnType<typeof lidarPicksOf>;
  readonly siteLineUp: SiteLineUp;
  readonly sunlight: Readonly<Record<string, RoofSunlight>> | null;
  readonly drag: GroundPoint | null;
  readonly holding: boolean;
  readonly onScan: boolean;
  readonly movedM: number | null;
  readonly mapDrag: SiteLineUp | null;
  /** How many roofs the system placed this opening, while that is said. */
  readonly placed: number | null;
  /** The ground each roof stands on (G1); `undefined` before the data comes. */
  readonly grounds: readonly number[] | undefined;
}

/** LiDAR's screen but its moves, from what it is built from alone: the same facts, the same screen. */
export function lidarScreenOf(at: LidarScreenFacts): Omit<LidarScreen, 'moves'> {
  const { view, editable, document, buildings, picks } = at;
  const { picked } = picks;
  const roofs = document?.roofs ?? [];
  const lineUp = at.mapDrag ?? at.siteLineUp;
  const moment = {
    view,
    scanIn: at.scan === 'in',
    canEdit: editable,
    sheetOpen: picks.sheet !== null,
    draggedM: at.drag === null ? null : Math.hypot(at.drag.east, at.drag.north),
    holding: at.holding,
    onScan: at.onScan,
    movedM: at.movedM,
    placed: at.placed,
  };
  const sunOf = (index: number) => shareOf(at.sunlight?.[roofs[index]?.id ?? '']);
  return {
    view,
    scan: at.scan,
    mesh: at.mesh,
    lineUp,
    photo: at.photo,
    canEdit: editable,
    picked,
    sheet: picks.sheet === null ? null : { ...picks.sheet, share: sunOf(picks.sheet.index) },
    hint: lidarHintOf(moment),
    foot: lidarFootOf(moment),
    // Each pin on its roof's own open top: a stair room standing on a roof carries its own.
    pins: buildings.flatMap((b) => {
      const spots = topTagSpotsOf(b.members.map((index) => roofs[index]?.corners ?? []));
      return b.members.map((index, spot) => ({
        index,
        spot: spots[spot] ?? { east: 0, north: 0 },
        share: sunOf(index),
        picked: picked.includes(index),
        warn: picks.warned.includes(index),
        groundM: at.grounds?.[index] ?? 0,
      }));
    }),
  };
}
