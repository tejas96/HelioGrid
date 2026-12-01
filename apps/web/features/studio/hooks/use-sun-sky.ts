import type { StudioScreen } from '@heliogrid/data/react';
import { useFormat } from '@heliogrid/ui';
import { useMemo } from 'react';
import type { StudioSiteShade } from '../components/StudioSiteShade';
import type { StudioSunSky } from '../components/StudioSunSky';

export type SunSkyShown = Omit<
  Parameters<typeof StudioSunSky>[0],
  'palette' | 'centre' | 'radiusM' | 'frame' | 'free' | 'clear'
> & {
  readonly shade: Parameters<typeof StudioSiteShade>[0];
};

/** The path marks every second hour, every third on a phone, as the day line does. */
const HOURS_WIDE = 2;
const HOURS_PHONE = 3;

/**
 * The web's half of the sun's scene: the picked sun, the day's path and its hours with their
 * times formatted for the market (the scene draws no words of its own); `null` while the bar is
 * closed.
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
  if (view === null) return null;
  // LiDAR stays dark (R11): its light and shadows, but no path, no hours and no disc — so the
  // camera never turns to frame a path either.
  if (studio.lidar.view.on) {
    return { shade: { grids, drawn, lineUp }, sun: view.sun, path: [], hours: [], disc: false };
  }
  const every = phone ? HOURS_PHONE : HOURS_WIDE;
  return {
    disc: true,
    shade: { grids, drawn, lineUp },
    sun: view.sun,
    path: view.path,
    hours: view.hours
      .filter((hour) => hour.at.hour % every === 0)
      .map((hour) => ({ sun: hour, label: format.time(hour.at.hhmm) })),
  };
}
