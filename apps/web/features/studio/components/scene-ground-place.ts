import type { StudioPicture } from '@heliogrid/data/react';
import type { RoofTopPicture } from './photo-reader';
import type { ClearGround } from './StudioCameraRig';
import { clearGroundOf } from './StudioPictureGround';

/**
 * Where the scene's pictures lie on the ground (`T-M05-002`): the sky picture stretched about the
 * pin by the first true length, the straight-down picture moved by the line-up, and the boxes the
 * roofs' tops and the camera read from them.
 */

/** A box of ground stretched about the pin, as the picture is by the first true length. */
function scaledBox<B extends ClearGround>(box: B | null, scale: number): B | null {
  if (box === null || scale === 1) return box;
  return {
    ...box,
    west: box.west * scale,
    east: box.east * scale,
    south: box.south * scale,
    north: box.north * scale,
  };
}

/** The picture a roof's top wears, laid where the stretched — or moved — picture lies. */
function scaledTop(top: RoofTopPicture, scale: number, shift: GroundShift | null): RoofTopPicture {
  const box = scaledBox(top, scale) ?? top;
  if (shift === null) return box;
  return {
    ...box,
    west: box.west + shift.east,
    east: box.east + shift.east,
    south: box.south + shift.north,
    north: box.north + shift.north,
  };
}

/** The straight-down picture's move by the line-up, east and north. */
export type GroundShift = { readonly east: number; readonly north: number };

/** The picture the roofs' tops wear: the sky picture stretched, or your own where it lies. */
export function roofTopIn(
  kind: StudioPicture['kind'],
  sharp: RoofTopPicture | null,
  own: RoofTopPicture | null,
  scale: number,
  shift: GroundShift | null,
): RoofTopPicture | null {
  if (kind === 'sky') return sharp === null ? null : scaledTop(sharp, scale, shift);
  return kind === 'own' ? own : null;
}

/** The camera's room: the sky picture's sharp ground, or the scan's while LiDAR hides the picture. */
export function cameraRoomOf(
  lidarOn: boolean,
  scanGround: ClearGround | null,
  picture: Parameters<typeof clearGroundOf>[0],
  pictureScale: number,
): ClearGround | null {
  if (lidarOn && scanGround !== null) return scanGround;
  return scaledBox(clearGroundOf(picture), pictureScale);
}

/** The straight-down picture lies in true metres: the first length's stretch is the sky picture's. */
export const groundScaleOf = (shift: GroundShift | null, designScale: number): number =>
  shift === null ? designScale : 1;
