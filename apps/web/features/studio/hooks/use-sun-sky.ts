import { type StudioScreen, type SunSkyView, sunSkyOf } from '@heliogrid/data/react';
import { useFormat } from '@heliogrid/ui';
import { useMemo } from 'react';
import type { StudioSiteShade } from '../components/StudioSiteShade';

/** The sun's scene with the page's words: each hour formatted for the market (the scene draws none). */
export type SunSkyShown = Omit<SunSkyView, 'hours'> & {
  readonly hours: readonly (SunSkyView['hours'][number] & { readonly label: string })[];
  /** A tap on a ghost path: that day becomes the day picked, as its chip does (rule S1). */
  readonly pickDay: StudioScreen['moves']['pickSunDay'];
  /** The shade's casters; how deep the shade is comes with the light. */
  readonly shade: Omit<Parameters<typeof StudioSiteShade>[0], 'shade'>;
};

/** The path marks every second hour, every third on a phone, as the day line does. */
const HOURS_WIDE = 2;
const HOURS_PHONE = 3;

/**
 * The web's half of the sun's scene: the data's sky (`sunSkyOf`) with its hours formatted for the
 * market, the day a ghost's tap picks, and the shade's casters; `null` while the bar is closed.
 */
export function useSunSky(studio: StudioScreen, phone: boolean): SunSkyShown | null {
  const format = useFormat();
  const { view } = studio.sunBar;
  // The casters are built again only when the roofs or the grids change, never as the sun moves.
  const roofs = studio.shown?.roofs;
  const levels = studio.scene.levels;
  const drawn = useMemo(() => ({ roofs: roofs ?? [], levels }), [roofs, levels]);
  const { layers, lineUp } = studio.site;
  const grids = useMemo(
    () => layers.filter((layer) => layer.skip === null).map((layer) => layer.grid),
    [layers],
  );
  const dark = studio.lidar.view.on;
  const every = phone ? HOURS_PHONE : HOURS_WIDE;
  const sky = useMemo(
    () => (view === null ? null : sunSkyOf(view, dark, every)),
    [view, dark, every],
  );
  const { pickSunDay } = studio.moves;
  return useMemo(
    () =>
      sky === null
        ? null
        : {
            ...sky,
            hours: sky.hours.map((hour) => ({ ...hour, label: format.time(hour.at.hhmm) })),
            pickDay: pickSunDay,
            shade: { grids, drawn, lineUp },
          },
    [sky, format, pickSunDay, grids, drawn, lineUp],
  );
}
