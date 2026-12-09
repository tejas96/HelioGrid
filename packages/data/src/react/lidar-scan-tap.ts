import type { SightAt, SiteLineUp, StudioDocument } from '@heliogrid/domain';
import { type ScanTapped, type SiteGrids, scanTappedOf } from '@heliogrid/domain/studio-kernel';
import { useState } from 'react';
import type { LidarScanCard } from './lidar-view';

/**
 * A tap in LiDAR on a scan building no roof is drawn on (`T-M05-002`): a small card with the
 * scan's height there, read only; one a drawn roof stands on opens that roof's sheet instead. The
 * card shows only while LiDAR is on, and goes when a roof's sheet opens or the card is closed.
 */
export function useLidarScanTap(
  /** LiDAR is on, and its scan is in. */
  live: boolean,
  site: { readonly grids: SiteGrids | null; readonly lineUp: SiteLineUp },
  /** The design as LiDAR draws it: each roof at its straight-down place. */
  document: StudioDocument | null,
): {
  readonly card: LidarScanCard | null;
  readonly setCard: (card: LidarScanCard | null) => void;
  readonly scanAt: (at: SightAt) => ScanTapped | null;
} {
  const [card, setCard] = useState<LidarScanCard | null>(null);
  const { grids, lineUp } = site;
  return {
    card: live ? card : null,
    setCard,
    scanAt: (at) =>
      grids === null || document === null || !live
        ? null
        : scanTappedOf(grids, at, lineUp, document.roofs),
  };
}
