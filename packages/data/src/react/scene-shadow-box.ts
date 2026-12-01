import { type GroundBox, type RoofScene, type ShadowBox, shadowBoxOf } from '@heliogrid/domain';

/**
 * Where the 3D's shadows fall (`T-M05-002`, S2.5, H14): domain's box over the roofs as the scene
 * draws them — their points times the picture's scale — and over the scan's ground wherever the
 * scan shows (LiDAR, the 3D view in the real street), with the sun's bar open or not.
 */
export function sceneShadowBoxOf(
  scene: RoofScene,
  scale: number,
  scan: GroundBox | null,
): ShadowBox {
  const points = scene.prisms.flatMap((prism) => prism.outer);
  const easts = points.map((point) => point.east * scale);
  const norths = points.map((point) => point.north * scale);
  const roofs =
    points.length === 0
      ? null
      : {
          west: Math.min(...easts),
          east: Math.max(...easts),
          south: Math.min(...norths),
          north: Math.max(...norths),
          tallestM: Math.max(0, ...scene.prisms.map((prism) => prism.topM)),
        };
  return shadowBoxOf(roofs, scan);
}
