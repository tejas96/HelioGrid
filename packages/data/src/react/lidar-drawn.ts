import { documentOn, type GroundPoint, type History, type StudioDocument } from '@heliogrid/domain';
import { roofsMoved } from '@heliogrid/domain/studio-kernel';

/** The design as LiDAR shows it while a drag holds the building; `null` when nothing is held. */
export function previewOf(held: {
  readonly base: History<StudioDocument> | null;
  readonly roots: Parameters<typeof roofsMoved>[1];
  readonly drag: GroundPoint | null;
}): StudioDocument | null {
  const { base, drag } = held;
  // At the straight-down places, where LiDAR draws the roofs and a LiDAR move writes them.
  return drag !== null && base !== null
    ? roofsMoved(onStraightDown(base.present), held.roots, drag).document
    : null;
}

/**
 * The design as LiDAR draws it: every roof at its straight-down place, the true one, and read as
 * the straight-down picture shown, so nothing reads a shift onto it twice. It is drawn, never kept.
 */
export function onStraightDown(document: StudioDocument, rise = 0): StudioDocument {
  const { shiftBy: _shifts, ...rest } = documentOn(document, 'straight_down');
  if (rise === 0) return { ...rest, linesOf: 'straight_down' };
  // A roof on the ground at the system's height rises with the scan held; what stands on it with it.
  const roofs = rest.roofs.map((roof) => {
    const onGround = roof.on === undefined && roof.partOf === undefined;
    const { height } = roof;
    if (!onGround || height === null || height.setBy === 'person') return roof;
    return { ...roof, height: { ...height, metres: height.metres + rise } };
  });
  return { ...rest, roofs, linesOf: 'straight_down' };
}
