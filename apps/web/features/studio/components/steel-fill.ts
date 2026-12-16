import type { SpotFamily, SteelPartsDrawn } from '@heliogrid/data/react';
import { type BufferGeometry, type InstancedMesh, Matrix4 } from 'three';
import { showsAny, showsTrue } from './steel-detail';
import {
  barMatrixOf,
  plainBarOf,
  sectionBarOf,
  spotMatrixOf,
  spotShapesOf,
  trianglesOf,
} from './steel-meshes';

/**
 * The steel's meshes, filled by the looks (`T-M05-005`, §12): each section's true bars, the plain boxes,
 * and the small parts — the feet stay on a plain box's table, a bolt or a clamp only on a true one.
 */

/** A plain box with no section of its own (a shield strip): its width and height, in metres. */
const STRIP_WIDE_M = 0.02;
const STRIP_THIN_M = 0.002;
/** A bar whose section the frame does not name, in triangles: a plain box. */
const BOX_TRIANGLES = 12;
export const FAMILIES: readonly SpotFamily[] = ['block', 'plate', 'bolt', 'clamp', 'small'];
/** The small parts a plain box's table still shows: the feet, which stand far larger than a bolt. */
const FAR_FAMILIES: ReadonlySet<SpotFamily> = new Set(['block', 'plate']);
const MM = 1_000;

/** The meshes the looks fill: one for each section, the plain boxes, one for each kind of small part. */
export interface SteelMeshes {
  readonly sections: (InstancedMesh | null)[];
  plain: InstancedMesh | null;
  readonly spots: Partial<Record<SpotFamily, InstancedMesh | null>>;
}

export interface Shapes {
  readonly sections: readonly BufferGeometry[];
  readonly plain: BufferGeometry;
  readonly spots: Readonly<Record<SpotFamily, BufferGeometry>>;
  /** Each table's triangles in its true shape. */
  readonly rowTriangles: readonly number[];
}

export function shapesOf(parts: SteelPartsDrawn): Shapes {
  const sections = parts.sizes.map(sectionBarOf);
  const each = sections.map(trianglesOf);
  const rowTriangles = parts.rows.map(({ bars }) => {
    let sum = 0;
    for (let i = bars[0]; i < bars[1]; i++)
      sum += each[parts.bars.size[i] as number] ?? BOX_TRIANGLES;
    return sum;
  });
  return { sections, plain: plainBarOf(), spots: spotShapesOf(), rowTriangles };
}

/** How many bars each section holds, and how many small parts each family. */
export function roomsOf(parts: SteelPartsDrawn, families: readonly SpotFamily[]) {
  const sections = parts.sizes.map(() => 0);
  for (let i = 0; i < parts.bars.count; i++) {
    const size = parts.bars.size[i] as number;
    if (size < sections.length) sections[size] = (sections[size] ?? 0) + 1;
  }
  const spots: Record<SpotFamily, number> = { block: 0, plate: 0, bolt: 0, clamp: 0, small: 0 };
  for (let i = 0; i < parts.spots.count; i++) {
    const family = families[parts.spots.kind[i] as number] ?? 'small';
    spots[family] += 1;
  }
  return { sections, spots };
}

/** Each section's true bars and the plain boxes; how many went to each. */
function fillBars(parts: SteelPartsDrawn, looks: Uint8Array, meshes: SteelMeshes, matrix: Matrix4) {
  const counts = parts.sizes.map(() => 0);
  let plain = 0;
  const { bars, sizes } = parts;
  for (let i = 0; i < bars.count; i++) {
    const row = bars.row[i] as number;
    const size = bars.size[i] as number;
    const section = sizes[size];
    const own = meshes.sections[size];
    if (showsTrue(looks, row) && own != null && section !== undefined) {
      own.setMatrixAt(counts[size] ?? 0, barMatrixOf(parts, i, 1, 1, matrix));
      counts[size] = (counts[size] ?? 0) + 1;
    } else if (showsAny(looks, row) && meshes.plain !== null) {
      const [b, h] =
        section === undefined ? [STRIP_WIDE_M, STRIP_THIN_M] : [section.b / MM, section.h / MM];
      meshes.plain.setMatrixAt(plain++, barMatrixOf(parts, i, b, h, matrix));
    }
  }
  return { counts, plain };
}

/** The small parts: the feet on every table drawn, a bolt or a clamp only on a true one. */
function fillSpots(
  parts: SteelPartsDrawn,
  families: readonly SpotFamily[],
  looks: Uint8Array,
  meshes: SteelMeshes,
  matrix: Matrix4,
) {
  const counts: Partial<Record<SpotFamily, number>> = {};
  const { spots } = parts;
  for (let i = 0; i < spots.count; i++) {
    const family = families[spots.kind[i] as number] ?? 'small';
    const row = spots.row[i] as number;
    const mesh = meshes.spots[family];
    const shown = showsTrue(looks, row) || (showsAny(looks, row) && FAR_FAMILIES.has(family));
    if (mesh == null || !shown) continue;
    const n = counts[family] ?? 0;
    mesh.setMatrixAt(n, spotMatrixOf(parts, i, family, matrix));
    counts[family] = n + 1;
  }
  return counts;
}

/** A mesh holds this many of its parts now. */
function filled(mesh: InstancedMesh | null | undefined, count: number) {
  if (mesh == null) return;
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}

/** Fill each mesh with the parts of the tables its look shows. */
export function fill(
  parts: SteelPartsDrawn,
  families: readonly SpotFamily[],
  looks: Uint8Array,
  meshes: SteelMeshes,
) {
  const matrix = new Matrix4();
  const bars = fillBars(parts, looks, meshes, matrix);
  const spots = fillSpots(parts, families, looks, meshes, matrix);
  for (const [size, mesh] of meshes.sections.entries()) filled(mesh, bars.counts[size] ?? 0);
  filled(meshes.plain, bars.plain);
  for (const family of FAMILIES) filled(meshes.spots[family], spots[family] ?? 0);
}
