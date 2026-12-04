import {
  type SceneShadeField,
  type StudioScreen,
  type SunSkyDay,
  type SunSkyNow,
  sunSkyDayOf,
  sunSkyNowOf,
  useSettled,
} from '@heliogrid/data/react';
import { useFormat } from '@heliogrid/ui';
import { useMemo } from 'react';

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
  /** The height map as what casts the shade; `null` until the site's grids come. */
  readonly shade: SceneShadeField | null;
}

/** A change of the drawn roofs stands still this long, in milliseconds, before the shade field is made again. */
const FIELD_WAIT = 250;
/** The path marks every second hour, every third on a phone, where room is short. */
const HOURS_WIDE = 2;
const HOURS_PHONE = 3;

/**
 * The web's half of the sun's scene: the data's two parts (`sunSkyDayOf`, `sunSkyNowOf`), the sun's
 * time in the market's format, the day a ghost's tap picks, and the height map that casts the
 * shade; `null` while the strip is closed.
 */
export function useSunSky(studio: StudioScreen, phone: boolean): SunSkyShown | null {
  const format = useFormat();
  const { view } = studio.sunBar;
  // The shade field is made again only when the roofs, the line-up or the grids change, never as
  // the sun moves — only while the strip is open, and only once a change of a roof has stood
  // still: the whole site's field is too much work for each step of a height in hand.
  const roofs = studio.shown?.roofs;
  const levels = studio.scene.levels;
  const extra = studio.objectsDrawn.shadeCuts;
  const drawn = useSettled(
    useMemo(() => ({ roofs: roofs ?? [], levels, extra }), [roofs, levels, extra]),
    FIELD_WAIT,
  );
  const { shadeFieldOf } = studio.site;
  const open = view !== null;
  const shade = useMemo(() => (open ? shadeFieldOf(drawn) : null), [open, shadeFieldOf, drawn]);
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
  return useMemo(() => {
    if (day === null || now === null) return null;
    const time = now.sun === null ? null : format.time(now.sun.at.hhmm);
    return { day, now, time, pickDay: pickSunDay, shade };
  }, [day, now, format, pickSunDay, shade]);
}
