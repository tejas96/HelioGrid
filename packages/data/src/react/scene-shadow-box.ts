import {
  type HeightGrid,
  type RoofScene,
  type ShadowBox,
  type SiteLineUp,
  shadowBoxOf,
} from '@heliogrid/domain';

/**
 * Where the 3D's shadows fall (`T-M05-002`, S2.5, H14): domain's box over the roofs as the scene
 * draws them — their points times the picture's scale — and over the sharp scan where the map is
 * lined up.
 */
export function sceneShadowBoxOf(
  scene: RoofScene,
  scale: number,
  grids: readonly HeightGrid[],
  lineUp: SiteLineUp | null,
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
  const shift = lineUp ?? { east: 0, north: 0 };
  const scan =
    grids.length === 0
      ? null
      : {
          west: Math.min(...grids.map((grid) => grid.west)) + shift.east,
          east: Math.max(...grids.map((grid) => grid.west + grid.cols * grid.stepM)) + shift.east,
          south: Math.min(...grids.map((grid) => grid.south)) + shift.north,
          north:
            Math.max(...grids.map((grid) => grid.south + grid.rows * grid.stepM)) + shift.north,
        };
  return shadowBoxOf(roofs, scan);
}
