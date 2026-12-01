'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { StudioHeightKey } from './StudioHeightKey';

const PER_CENT = 100;

/**
 * LiDAR's key (`T-M05-002g`, board frames 5, 7, 15): Sunlight's colours from the site's shadiest
 * metre to its sunniest while Sunlight shows, else the heights' from the street to the highest roof near; none in Photo
 * without Sunlight, where no colour needs one.
 */
export function StudioLidarKey({
  studio,
  words,
  inPanel,
}: {
  studio: SteadyStudio;
  words: StudioCanvasWords;
  /** Inside Move's Map tab, under its Sunlight switch; else on the 3D. */
  inPanel: boolean;
}) {
  const format = useFormat();
  const { view } = studio.lidar;
  const { key, sunlightKey } = studio.site;
  if (view.sunlight) {
    // Its ends are the site's own lowest and highest share: a loading line until Sunlight is in.
    const shareOf = (share: number) =>
      words.sitePercent(format.number(Math.round(share * PER_CENT)));
    return (
      <StudioHeightKey
        name={words.lidarKeySun}
        sun
        ends={
          sunlightKey === null
            ? null
            : { low: shareOf(sunlightKey.low), high: shareOf(sunlightKey.high) }
        }
        inPanel={inPanel}
        {...(studio.site.sunlightByPvgis ? { credit: words.siteCredit('pvgis') } : {})}
      />
    );
  }
  if (view.look !== 'heights' || key === null) return null;
  const heightOf = (metres: number) => format.roofHeight(metres, studio.units);
  return (
    <StudioHeightKey
      name={words.lidarKeyHeights}
      sun={false}
      ends={{ low: heightOf(key.lowM), high: heightOf(key.highM) }}
      inPanel={inPanel}
    />
  );
}
