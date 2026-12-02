import {
  type ShadeLayer,
  type StudioScreen,
  type SunSkyDay,
  type SunSkyNow,
  sunSkyDayOf,
  sunSkyNowOf,
} from '@heliogrid/data/react';
import { useFormat } from '@heliogrid/ui';
import { useMemo } from 'react';
import type { StudioSiteShade } from '../components/StudioSiteShade';

/**
 * The sun's scene with the page's words, in the two parts the data makes of it: the day's — the
 * same object through a slide and a play, so its paths and dots are drawn once — and the moment's.
 */
export interface SunSkyShown {
  readonly day: SunSkyDay;
  readonly now: SunSkyNow;
  /** The time that rides on the sun, formatted for the market; `null` with no sun drawn. */
  readonly time: string | null;
  /** A tap on a ghost path: that day becomes the day picked, as its chip does (rule S1). */
  readonly pickDay: StudioScreen['moves']['pickSunDay'];
  /** The shade's casters; how deep the shade is comes with the light. */
  readonly shade: Omit<Parameters<typeof StudioSiteShade>[0], 'clear'>;
}

const NO_LAYERS: readonly ShadeLayer[] = [];

/** The path marks every second hour, every third on a phone, where room is short. */
const HOURS_WIDE = 2;
const HOURS_PHONE = 3;

/**
 * The web's half of the sun's scene: the data's two parts (`sunSkyDayOf`, `sunSkyNowOf`), the sun's
 * time in the market's format, the day a ghost's tap picks, and the shade's casters; `null` while
 * the strip is closed.
 */
export function useSunSky(studio: StudioScreen, phone: boolean): SunSkyShown | null {
  const format = useFormat();
  const { view } = studio.sunBar;
  // The casters are built again only when the roofs or the grids change, never as the sun moves.
  const roofs = studio.shown?.roofs;
  const levels = studio.scene.levels;
  const drawn = useMemo(() => ({ roofs: roofs ?? [], levels }), [roofs, levels]);
  const { shadeLayers, lineUp } = studio.site;
  // The clean blocks are worked only while the strip is open, and once for the site's data.
  const open = view !== null;
  const layers = useMemo(() => (open ? shadeLayers() : NO_LAYERS), [open, shadeLayers]);
  const dark = studio.lidar.view.on;
  const every = phone ? HOURS_PHONE : HOURS_WIDE;
  // The day's own facts are the same objects at every moment of the day (`sunBarAt`).
  const path = view?.path;
  const hours = view?.hours;
  const ghosts = view?.ghosts;
  const day = useMemo(
    () =>
      path === undefined || hours === undefined || ghosts === undefined
        ? null
        : sunSkyDayOf({ path, hours, ghosts }, dark, every),
    [path, hours, ghosts, dark, every],
  );
  const now = useMemo(() => (view === null ? null : sunSkyNowOf(view, dark)), [view, dark]);
  const { pickSunDay } = studio.moves;
  const shade = useMemo(() => ({ layers, drawn, lineUp }), [layers, drawn, lineUp]);
  return useMemo(() => {
    if (day === null || now === null) return null;
    const time = now.sun === null ? null : format.time(now.sun.at.hhmm);
    return { day, now, time, pickDay: pickSunDay, shade };
  }, [day, now, format, pickSunDay, shade]);
}
