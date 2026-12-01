import {
  type SunBarView,
  type SunClock,
  type SunDay,
  type SunPosition,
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
  /** The sun's disc; `null` while it is under the horizon, and in LiDAR. */
  readonly sun: { readonly toward: TowardSun; readonly elevationDegrees: number } | null;
  readonly path: readonly TowardSun[];
  /** The path's highest sun: where the sun's view frames the path from; `null` with no path. */
  readonly noon: SunPosition | null;
  readonly ghosts: readonly { readonly day: SunDay; readonly path: readonly TowardSun[] }[];
  readonly hours: readonly { readonly toward: TowardSun; readonly at: SunClock }[];
  /** Which hour marks show beside the roofs' labels on the screen (rule S2). */
  readonly hoursShown: typeof sunHoursShownOf;
}

/** The sun's scene for the bar's view; LiDAR stays dark (R11): its light alone, nothing drawn. */
export function sunSkyOf(view: SunBarView, dark: boolean, everyHours: number): SunSkyView {
  if (dark) {
    return { sun: null, path: [], noon: null, ghosts: [], hours: [], hoursShown: sunHoursShownOf };
  }
  const noon = view.path.reduce<SunPosition | null>(
    (high, at) => (high === null || at.elevationDegrees > high.elevationDegrees ? at : high),
    null,
  );
  return {
    sun:
      view.sun === null
        ? null
        : { toward: towardSunOf(view.sun), elevationDegrees: view.sun.elevationDegrees },
    path: view.path.map(towardSunOf),
    noon:
      noon === null
        ? null
        : { azimuthDegrees: noon.azimuthDegrees, elevationDegrees: noon.elevationDegrees },
    ghosts: view.ghosts.map((ghost) => ({ day: ghost.day, path: ghost.path.map(towardSunOf) })),
    hours: view.hours
      .filter((hour) => hour.at.hour % everyHours === 0)
      .map((hour) => ({ toward: towardSunOf(hour), at: hour.at })),
    hoursShown: sunHoursShownOf,
  };
}
