'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { StudioHeightKey } from './StudioHeightKey';

const PER_CENT = 100;

/** What LiDAR's key says: its name, which colours, its two ends (`null` while worked out). */
interface LidarKeyShown {
  readonly name: TranslatedText;
  readonly sun: boolean;
  readonly ends: { readonly low: string; readonly high: string } | null;
  readonly credit?: TranslatedText;
}

/**
 * LiDAR's key: Sunlight's colours from the site's shadiest metre to its sunniest while Sunlight
 * shows, else the heights' from the street to the highest roof near; none in Photo without
 * Sunlight, where no colour needs one.
 */
function useLidarKey(studio: SteadyStudio, words: StudioCanvasWords): LidarKeyShown | null {
  const format = useFormat();
  const { view } = studio.lidar;
  const { key, sunlightKey } = studio.site;
  if (view.look === 'sunlight') {
    // Its ends are the site's own lowest and highest share: a loading line until Sunlight is in.
    const shareOf = (share: number) =>
      words.sitePercent(format.number(Math.round(share * PER_CENT)));
    return {
      name: words.lidarKeySun,
      sun: true,
      ends:
        sunlightKey === null
          ? null
          : { low: shareOf(sunlightKey.low), high: shareOf(sunlightKey.high) },
      ...(studio.site.sunlightByPvgis ? { credit: words.siteCredit('pvgis') } : {}),
    };
  }
  if (view.look !== 'heights' || key === null) return null;
  const heightOf = (metres: number) => format.roofHeight(metres, studio.units);
  return {
    name: words.lidarKeyHeights,
    sun: false,
    ends: { low: heightOf(key.lowM), high: heightOf(key.highM) },
  };
}

/** The key in the LiDAR card, under what it belongs to. */
export function StudioLidarKey({
  studio,
  words,
}: {
  studio: SteadyStudio;
  words: StudioCanvasWords;
}) {
  const key = useLidarKey(studio, words);
  if (key === null) return null;
  return <StudioHeightKey {...key} inPanel />;
}

/**
 * The key chip (`T-M05-002`, M8): with the card folded while colours show, the colour bar and its
 * two ends beside the card's button, so the colours never stand unexplained.
 */
export function LidarKeyChip({
  studio,
  words,
}: {
  studio: SteadyStudio;
  words: StudioCanvasWords;
}) {
  const key = useLidarKey(studio, words);
  if (key === null) return null;
  const said = key.ends === null ? key.name : `${key.name}: ${key.ends.low} – ${key.ends.high}`;
  return (
    <span
      className="hg-studio-glass hg-lidar-key-chip hg-studio-key"
      data-sun={key.sun}
      role="img"
      aria-label={said}
    >
      <span className="hg-studio-key-bar" />
      {key.ends === null ? null : <span>{`${key.ends.low} – ${key.ends.high}`}</span>}
    </span>
  );
}
