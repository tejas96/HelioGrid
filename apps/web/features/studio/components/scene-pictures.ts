import type { StudioPicture } from '@heliogrid/data/react';
import type { Sharpness } from './camera-limits';
import type { SceneFit } from './camera-poses';
import type { RoofTopPicture } from './photo-reader';
import { clearGroundOf, roofsOnSharp } from './picture-ground-room';
import type { ClearGround } from './StudioCameraRig';

/**
 * The scene's pictures (`T-M05-002`): the sky picture stretched about the pin by the first true
 * length, the one picture the roof tops wear, the camera's room on it, and its sharpness.
 */

/** A box of ground stretched about the pin, as the picture is by the first true length. */
export function scaledBox<B extends ClearGround>(box: B | null, scale: number): B | null {
  if (box === null || scale === 1) return box;
  return {
    ...box,
    west: box.west * scale,
    east: box.east * scale,
    south: box.south * scale,
    north: box.north * scale,
  };
}

/** The picture a roof's top wears, laid where the stretched picture lies. */
const scaledTop = (top: RoofTopPicture, scale: number): RoofTopPicture =>
  scaledBox(top, scale) ?? top;

/**
 * The picture the roofs' tops wear: the sky picture stretched — its sharp centre while every roof
 * lies on it, else the surround, as one model wears one picture — or your own where it lies.
 */
export function roofTopIn(
  kind: StudioPicture['kind'],
  sky: { readonly sharp: RoofTopPicture | null; readonly around: RoofTopPicture | null },
  own: RoofTopPicture | null,
  scale: number,
  onSharp: boolean,
): RoofTopPicture | null {
  if (kind === 'own') return own;
  if (kind !== 'sky' || sky.sharp === null) return null;
  if (onSharp || sky.around === null) return scaledTop(sky.sharp, scale);
  return scaledTop(sky.around, scale);
}

/** Whether the roofs lie on the stretched sharp centre's solid part; with no roofs, they do. */
export const roofsOnSharpIn = (
  sharp: RoofTopPicture | null,
  scale: number,
  roofs: SceneFit | null,
) => sharp === null || roofs === null || roofsOnSharp(scaledTop(sharp, scale), roofs);

/** A picture is chosen and its texture not drawn yet: the roofs that will wear it wait, plain. */
export const pictureComing = (
  kind: StudioPicture['kind'],
  sharp: RoofTopPicture | null,
  own: RoofTopPicture | null,
) => (kind === 'sky' && sharp === null) || (kind === 'own' && own === null);

/**
 * What the roofs wait for, plain, before they wear a picture: the picture, and — for roofs off the
 * sharp centre — the surround while it is built, so they are built once, never first in the sharp
 * picture's see-through edge. A surround that never decodes leaves them plain, never see-through.
 */
export const roofsPictureComing = (
  picture: StudioPicture,
  sky: { readonly sharp: RoofTopPicture | null; readonly around: RoofTopPicture | null },
  own: RoofTopPicture | null,
  onSharp: boolean,
) =>
  pictureComing(picture.kind, sky.sharp, own) ||
  (picture.kind === 'sky' && picture.laid.around.length > 0 && sky.around === null && !onSharp);

/** The camera's room: the sky picture's sharp ground, or the scan's while LiDAR hides the picture. */
export function cameraRoomOf(
  lidarOn: boolean,
  scanGround: ClearGround | null,
  picture: Parameters<typeof clearGroundOf>[0],
  aroundLaid: boolean,
  pictureScale: number,
): ClearGround | null {
  if (lidarOn && scanGround !== null) return scanGround;
  return scaledBox(clearGroundOf(picture, aroundLaid), pictureScale);
}

/**
 * The camera's sharpness: the sharp centre's, which sets how close it comes, and the one the first
 * view opens on — the surround's where there is one, so it shows the street as before.
 */
export function sharpnessOf(picture: StudioPicture, scale: number): Sharpness {
  if (picture.kind !== 'sky') return { metresPerPixel: null, openingMetresPerPixel: null };
  return {
    metresPerPixel: picture.metresPerPixel * scale,
    openingMetresPerPixel: (picture.aroundMetresPerPixel ?? picture.metresPerPixel) * scale,
  };
}
