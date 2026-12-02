import {
  type SceneLight,
  type SceneSky,
  type SunBarView,
  type SunClock,
  type SunDay,
  type SunPosition,
  sceneLightOf,
  sceneSkyOf,
  sunHoursShownOf,
  towardSunOf,
} from '@heliogrid/domain';

/** A unit step toward the sun in the scene (x east, y up, z south). */
export type TowardSun = readonly [number, number, number];

/**
 * The sun's scene as the 3D draws it (`T-M05-002`, S2.2): the day picked as one solid path with
 * its hours and its sun, the other days as faint ghosts a tap makes the day (R14, R15). Every
 * point is a step toward the sun, worked once here, so the disc, the paths and the light agree.
 */
export interface SunSkyView {
  /** The sun's disc, warm when low (R13); `null` while it is under the horizon, and in LiDAR. */
  readonly sun: {
    readonly toward: TowardSun;
    readonly elevationDegrees: number;
    readonly warmth: number;
  } | null;
  readonly path: readonly TowardSun[];
  /** The path's highest sun: where the sun's view frames the path from; `null` with no path. */
  readonly noon: SunPosition | null;
  readonly ghosts: readonly { readonly day: SunDay; readonly path: readonly TowardSun[] }[];
  readonly hours: readonly { readonly toward: TowardSun; readonly at: SunClock }[];
  /** Which hour marks show beside the roofs' labels on the screen (rule S2). */
  readonly hoursShown: typeof sunHoursShownOf;
  /** The sky by the true sun's height (R17); `null` in LiDAR, which stays dark. */
  readonly sky: SceneSky | null;
}

/** The scene's light: where it comes from, and the domain's shares of it (S2.3). */
export interface SceneLightView extends SceneLight {
  readonly toward: TowardSun;
}

/** The light stands at least this high, so a set sun still lights the roofs from its side. */
const LIGHT_MIN_ELEVATION_DEG = 2;

/** The light of a sun, up or down: from where it stands, lifted just over the horizon. */
export function sceneLightViewOf(sun: SunPosition): SceneLightView {
  const lifted = {
    ...sun,
    elevationDegrees: Math.max(LIGHT_MIN_ELEVATION_DEG, sun.elevationDegrees),
  };
  return { toward: towardSunOf(lifted), ...sceneLightOf(sun.elevationDegrees) };
}

/**
 * Where the scene draws a sun: a step toward it, and a sun on the horizon — up by the one horizon,
 * its middle a little under the ground's level — on the ground's line, never under it.
 */
const drawnToward = (sun: SunPosition): TowardSun =>
  towardSunOf({ ...sun, elevationDegrees: Math.max(0, sun.elevationDegrees) });

/** The sun's scene for the bar's view; LiDAR stays dark (R11): its light alone, nothing drawn. */
export function sunSkyOf(view: SunBarView, dark: boolean, everyHours: number): SunSkyView {
  if (dark) {
    const hoursShown = sunHoursShownOf;
    return { sun: null, path: [], noon: null, ghosts: [], hours: [], hoursShown, sky: null };
  }
  const noon = view.path.reduce<SunPosition | null>(
    (high, at) => (high === null || at.elevationDegrees > high.elevationDegrees ? at : high),
    null,
  );
  return {
    sun:
      view.sun === null
        ? null
        : {
            toward: drawnToward(view.sun),
            elevationDegrees: view.sun.elevationDegrees,
            warmth: sceneLightOf(view.sun.elevationDegrees).warmth,
          },
    path: view.path.map(drawnToward),
    noon:
      noon === null
        ? null
        : { azimuthDegrees: noon.azimuthDegrees, elevationDegrees: noon.elevationDegrees },
    ghosts: view.ghosts.map((ghost) => ({ day: ghost.day, path: ghost.path.map(drawnToward) })),
    hours: view.hours
      .filter((hour) => hour.at.hour % everyHours === 0)
      .map((hour) => ({ toward: drawnToward(hour), at: hour.at })),
    hoursShown: sunHoursShownOf,
    sky: sceneSkyOf(view.trueSun.elevationDegrees),
  };
}
