'use client';
import type { GroundPoint, ViewPose, ZoomEnds } from '@heliogrid/domain';
// biome-ignore lint/plugin: the web's three.js camera alone carries out its own moves; the phone opens the studio in its web view
import { viewAfterSun, zoomAbout, zoomEndsOf } from '@heliogrid/domain';
import type CameraControlsImpl from 'camera-controls';
import { Spherical, Vector3 } from 'three';

/**
 * The studio camera's own moves, carried out on the rig (`T-M05-002`): a wheel's zoom about the
 * ground under the pointer, the view the person gets when the time strip closes, and whether the
 * zoom stands at a limit. The numbers
 * are `domain`'s (`view-moves.ts`); this reads the rig and moves it.
 */

/** A view of the camera, with the height it looks at. */
export type RigView = ViewPose & { readonly upM: number };

// Where the camera is going, read again for each move.
const going = new Spherical();
const aimed = new Vector3();

/** The view the camera is going to: where it looks, from how far, its tilt and its turn. */
export function rigView(rig: CameraControlsImpl): RigView {
  const at = rig.getTarget(aimed, true);
  const from = rig.getSpherical(going, true);
  return {
    target: { east: at.x, north: -at.z },
    upM: at.y,
    distance: from.radius,
    tilt: from.phi,
    turn: from.theta,
  };
}

/**
 * A wheel's or a pinch's zoom, `factor` times as far: the ground under the pointer (`about`, at
 * the height the camera looks at) stays under it, inside the camera's limits. `false` at a limit:
 * nothing moved.
 */
export function zoomRigAbout(
  rig: CameraControlsImpl,
  about: (upM: number) => GroundPoint | null,
  factor: number,
  move: boolean,
): boolean {
  const stand = rigView(rig);
  const limits = { nearest: rig.minDistance, farthest: rig.maxDistance };
  const next = zoomAbout(stand, about(stand.upM), factor, limits);
  if (next === stand) return false;
  void rig.dollyTo(next.distance, move);
  void rig.moveTo(next.target.east, stand.upM, -next.target.north, move);
  return true;
}

/** The view before the time strip opened, and the sun's view the camera was flown to. */
export interface SunViews {
  readonly before: RigView;
  readonly sun: ViewPose;
}

/**
 * The view for the camera when the time strip closes: the person's own from before it, or the one
 * they moved the sun's view to (`viewAfterSun`), looking at the height they looked at before.
 */
export function viewAsSunCloses(rig: CameraControlsImpl, kept: SunViews): RigView {
  return { ...viewAfterSun(kept.before, kept.sun, rigView(rig)), upM: kept.before.upM };
}

/** Whether the camera is going to the nearest or the farthest its limits allow now (A8). */
export function rigZoomEnds(rig: CameraControlsImpl): ZoomEnds {
  const { radius } = rig.getSpherical(going, true);
  return zoomEndsOf(radius, { nearest: rig.minDistance, farthest: rig.maxDistance });
}
