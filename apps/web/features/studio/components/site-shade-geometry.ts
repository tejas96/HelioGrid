import type { ShadeLayer } from '@heliogrid/data/react';
import { type DrawnCuts, shadeCasterOf, shadeCatcherOf } from '@heliogrid/data/react/studio';
import type { SiteLineUp } from '@heliogrid/domain';
import { BufferAttribute, BufferGeometry } from 'three';

const XYZ = 3;

/**
 * One grid of the site as a shadow caster (`T-M05-002`, part g, I4): the clean columns
 * `shadeCasterOf` stands, as one mesh the scene casts from and never draws.
 */
export function siteShadeGeometry(
  layer: ShadeLayer,
  drawn: DrawnCuts,
  lineUp: SiteLineUp,
): BufferGeometry {
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(shadeCasterOf(layer, drawn, lineUp), XYZ));
  return made;
}

/** A flat square of ground `[west, south, east, north]`, as two triangles' corners. */
function groundSquare([west, south, east, north]: readonly [number, number, number, number]) {
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, south],
    [east, north],
    [west, north],
  ].flatMap(([e, n]) => [e as number, 0, -(n as number)]);
}

/**
 * The shadows' catcher (`T-M05-002`, part g, I4): every layer's cells flat where they stand clean,
 * and the bare ground round them out to `reachM` from the pin, with the normals the shadow's bias
 * leans on.
 */
export function siteCatcherGeometry(
  layers: readonly ShadeLayer[],
  lineUp: SiteLineUp,
  reachM: number,
): BufferGeometry {
  const grids = layers.map((layer) => layer.grid);
  const maps = layers.map((layer) => shadeCatcherOf(layer, lineUp));
  // The ground round the maps' box: south and north of it right across, either side between.
  const west = Math.min(...grids.map((grid) => grid.west + lineUp.east));
  const south = Math.min(...grids.map((grid) => grid.south + lineUp.north));
  const east = Math.max(...grids.map((grid) => grid.west + lineUp.east + grid.cols * grid.stepM));
  const north = Math.max(
    ...grids.map((grid) => grid.south + lineUp.north + grid.rows * grid.stepM),
  );
  const round: readonly (readonly [number, number, number, number])[] =
    grids.length === 0
      ? [[-reachM, -reachM, reachM, reachM]]
      : [
          [-reachM, -reachM, reachM, south],
          [-reachM, north, reachM, reachM],
          [-reachM, south, west, north],
          [east, south, reachM, north],
        ];
  const ground = round
    .filter(([w, s, e, n]) => e > w && n > s)
    .flatMap((square) => groundSquare(square));
  const positions = new Float32Array(
    maps.reduce((sum, map) => sum + map.length, 0) + ground.length,
  );
  let at = 0;
  for (const map of maps) {
    positions.set(map, at);
    at += map.length;
  }
  positions.set(ground, at);
  const made = new BufferGeometry();
  made.setAttribute('position', new BufferAttribute(positions, XYZ));
  made.computeVertexNormals();
  return made;
}
