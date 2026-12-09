'use client';
import type { ObjectShown } from '@heliogrid/data/react';
import { useEffect, useState } from 'react';
import type { BufferGeometry, Material, Mesh, Object3D } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * The Objects step's models (`T-M05-003`): each served file is read once and kept for the page;
 * the Draco reader is the site's own copy, never an outside address.
 */

/** One drawn part of a model: its shape and its material, at its place in the model. */
export interface ModelPart {
  readonly geometry: BufferGeometry;
  readonly material: Material;
}

const ROOT = '/studio/objects';
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/studio/draco/'));
const kept = new Map<string, Promise<readonly ModelPart[]>>();

const isShade = (node: Object3D) =>
  node.userData.heliogrid_role === 'shade_proxy' || node.name.startsWith('Shade_Proxy');

/** A model's drawn parts, its hidden shade shapes left out. */
function partsOf(scene: Object3D): ModelPart[] {
  const parts: ModelPart[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || isShade(mesh) || (mesh.parent !== null && isShade(mesh.parent))) return;
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    parts.push({ geometry, material: mesh.material as Material });
  });
  return parts;
}

/** A level's file, or `null` for a thing drawn as a plain shape or by its shade only. */
const LEVEL = { lod0: 0, lod1: 1, lod2: 2 } as const;

/** The model file a thing is drawn from at its level; `null` for one drawn plain or by its shade only. */
export function shownFileOf(thing: ObjectShown): string | null {
  return thing.model === null || !(thing.drawn in LEVEL)
    ? null
    : modelFileOf(thing.model, LEVEL[thing.drawn as keyof typeof LEVEL]);
}

/**
 * The things drawn as models, by file and look: one instanced mesh each. A tree past the ones
 * drawn in full is drawn by its shade only: its lightest model casts, and nothing is drawn.
 */
export function modelGroupsOf(things: readonly ObjectShown[]): Map<string, ObjectShown[]> {
  const byFile = new Map<string, ObjectShown[]>();
  for (const thing of things) {
    if (thing.model === null) continue;
    const shadeOnly = thing.drawn === 'shade';
    if (shadeOnly ? !thing.casts : !(thing.drawn in LEVEL)) continue;
    const level = shadeOnly ? LEVEL.lod2 : LEVEL[thing.drawn as keyof typeof LEVEL];
    const key = `${modelFileOf(thing.model, level)}#${shadeOnly ? 'shade' : thing.look}`;
    byFile.set(key, [...(byFile.get(key) ?? []), thing]);
  }
  return byFile;
}

/** The file of a model at a detail level. */
export const modelFileOf = (model: string, level: 0 | 1 | 2) => `${ROOT}/${model}_lod${level}.glb`;

function partsAt(file: string): Promise<readonly ModelPart[]> {
  const known = kept.get(file);
  if (known !== undefined) return known;
  const read = loader.loadAsync(file).then((gltf) => partsOf(gltf.scene));
  // A file that failed is asked for again next time, not kept failed.
  read.catch(() => kept.delete(file));
  kept.set(file, read);
  return read;
}

/** Each file's parts once they have come; a file still on its way, or failed, is absent. */
export function useModelParts(files: readonly string[]): {
  readonly come: ReadonlyMap<string, readonly ModelPart[]>;
  /** The files that could not be read: their things are drawn as plain shapes. */
  readonly failed: ReadonlySet<string>;
} {
  const [come, setCome] = useState<ReadonlyMap<string, readonly ModelPart[]>>(() => new Map());
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const wanted = files.join('|');
  useEffect(() => {
    let live = true;
    for (const file of wanted === '' ? [] : wanted.split('|')) {
      partsAt(file)
        .then((parts) => {
          if (!live) return;
          setCome((before) => (before.has(file) ? before : new Map(before).set(file, parts)));
          // A file read on a later try is no longer failed: its things are drawn as the model.
          setFailed((before) => {
            if (!before.has(file)) return before;
            const after = new Set(before);
            after.delete(file);
            return after;
          });
        })
        .catch(() => {
          if (live) setFailed((before) => new Set(before).add(file));
        });
    }
    return () => {
      live = false;
    };
  }, [wanted]);
  return { come, failed };
}
