import {
  type LidarStatus,
  lidarStatusOf,
  type RoofFacts,
  type RoofName,
  roofNameOf,
  type StudioDocument,
} from '@heliogrid/domain';
import {
  type BuildingScanFit,
  type DrawnBuilding,
  roofIsFlat,
  SCAN_REACH_M,
} from '@heliogrid/domain/studio-kernel';
import type { LidarSheet } from './lidar-view';

/**
 * The roof whose sheet is open in LiDAR (`T-M05-002`, LiDAR made simple) and where it stands
 * against the scan: its building, which Move and a drag take whole, and the facts its sheet says.
 */

/** Heights this close agree. */
const SAME_HEIGHT_M = 0.05;

/** The scan's top for a roof, as the fit read it clearly; `null` where it reads no roof, or unclearly. */
export function scanTopOf(fit: BuildingScanFit | null, id: string | undefined): number | null {
  const read = id === undefined ? undefined : fit?.reads[id];
  return read?.kind === 'roof' && read.clear ? read.heightM : null;
}

export interface LidarPicks {
  /** The roofs lit, by index: the sheet's building for an editor, its one roof for a reader. */
  readonly picked: readonly number[];
  /** The sheet's building, which Move takes whole; `undefined` with no sheet open. */
  readonly one: DrawnBuilding | undefined;
  readonly oneFit: BuildingScanFit | null;
  /** The roof whose sheet is open, against the scan, but its sunlight; `null` with none. */
  readonly sheet: Omit<LidarSheet, 'share'> | null;
}

/** Where the sheet's roof stands against the scan. */
function statusOf(
  index: number,
  fit: BuildingScanFit | null,
  fitsIn: boolean,
  roofs: StudioDocument['roofs'],
  flat: boolean,
  heightM: number,
): LidarStatus | null {
  const id = roofs[index]?.id ?? '';
  const read = fit?.reads[id] ?? null;
  const scanM = flat ? scanTopOf(fit, id) : null;
  // A height the system set from this read is the read's own: never off.
  const heightOff =
    roofs[index]?.height?.setBy !== 'system' &&
    scanM !== null &&
    Math.abs(scanM - heightM) >= SAME_HEIGHT_M;
  return lidarStatusOf({
    picked: 1,
    fitsIn,
    away: fit?.shift != null,
    heightOff,
    beyondM: fit?.beyondReach === true ? SCAN_REACH_M : null,
    shift: fit?.shift ?? null,
    scanHeightM: scanM,
    unclear: read?.kind === 'roof' && !read.clear,
    noScanRoof: read?.kind !== 'roof',
  });
}

export function lidarPicksOf(input: {
  readonly document: StudioDocument | null;
  /** The roof whose sheet is open; `null` with none. */
  readonly sheetRoof: number | null;
  readonly editable: boolean;
  readonly buildings: readonly DrawnBuilding[];
  readonly fits: readonly BuildingScanFit[] | null;
  readonly facts: RoofFacts;
  readonly heightOf: (index: number) => number;
}): LidarPicks {
  const { document, buildings, fits, sheetRoof: index } = input;
  const roofs = document?.roofs ?? [];
  const one =
    index === null ? undefined : buildings.find((building) => building.members.includes(index));
  if (index === null || one === undefined || roofs[index] === undefined) {
    return { picked: [], one: undefined, oneFit: null, sheet: null };
  }
  const oneFit = fits?.[buildings.indexOf(one)] ?? null;
  const roof = roofs[index];
  const flat = roofIsFlat(roof, input.facts);
  const heightM = input.heightOf(index);
  const name: RoofName = (document === null ? null : roofNameOf(document, index)) ?? {
    kind: 'roof',
    number: index + 1,
  };
  // A building past the scan's reach was read where it stands, not on its own roof: no range.
  const range = oneFit?.beyondReach === true ? null : (oneFit?.ranges[roof.id] ?? null);
  const read = oneFit?.reads[roof.id];
  return {
    picked: input.editable ? one.members : [index],
    one,
    oneFit,
    sheet: {
      index,
      name,
      moves: one.members.length > 1 ? 'building' : 'roof',
      flat,
      heightM,
      range,
      scanM: read?.kind === 'roof' ? read.heightM : null,
      status: statusOf(index, oneFit, fits !== null, roofs, flat, heightM),
    },
  };
}
