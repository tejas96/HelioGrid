'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { ObjectShown } from '@heliogrid/data/react';
import type { GuideSpan } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';

import { useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  type InstancedMesh,
  type Material,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import { type ModelPart, modelFileOf, useModelParts } from './object-models';
import type { ObjectLengthInScene } from './objects-bar-note';
import { Ring, ThingMarks } from './StudioObjectMarks';

/**
 * What stands on and round the roof, in 3D (`T-M05-003`): each kind's real model, one instanced
 * mesh per model, level and look, so many things cost few draw calls; found things and the copy
 * waiting for a tap as glass; a ring under each found or picked thing; the keep-clear band round
 * the picked one. Scene space: x east, y up, z south.
 */

/** A level's file, or `null` for a thing drawn as a plain shape or by its shade only. */
const LEVEL = { lod0: 0, lod1: 1, lod2: 2 } as const;
const UP = new Vector3(0, 1, 0);
/** Glass lets the model and the picture through. */
const GLASS_OPACITY = 0.38;
/** A round's sides. */
const ROUND_SIDES = 32;
const HALF = 0.5;
const DEGREES = 180;

/**
 * Where each instance of a thing stands: each of its parts (one for a thing alone), turned with it,
 * at one part's size against the model's own.
 */
function matricesOf(thing: ObjectShown): Matrix4[] {
  const turn = new Quaternion().setFromAxisAngle(UP, (-thing.turnDeg * Math.PI) / DEGREES);
  const scale = new Vector3(
    thing.part.width / thing.modelSize.width,
    thing.height / thing.modelSize.height,
    thing.part.depth / thing.modelSize.depth,
  );
  return thing.parts.map(({ at, footM }) =>
    new Matrix4().compose(new Vector3(at.east, footM, -at.north), turn, scale),
  );
}

function useGlass(palette: ThemePalette): Material {
  const glass = useMemo(
    () =>
      new MeshStandardMaterial({
        color: palette['scene-roof-glass'],
        transparent: true,
        opacity: GLASS_OPACITY,
        roughness: 0.15,
        metalness: 0,
        depthWrite: false,
      }),
    [palette],
  );
  useEffect(() => () => glass.dispose(), [glass]);
  return glass;
}

/** One part of one model at one level and look, for every thing that shows it. */
const PartInstances = memo(function PartInstances({
  part,
  things,
  glass,
}: {
  part: ModelPart;
  things: readonly ObjectShown[];
  glass: Material | null;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const node = mesh.current;
    if (node === null) return;
    const matrices = things.flatMap(matricesOf);
    for (const [i, matrix] of matrices.entries()) node.setMatrixAt(i, matrix);
    node.count = matrices.length;
    node.instanceMatrix.needsUpdate = true;
    node.computeBoundingSphere();
    invalidate();
  }, [things, invalidate]);
  const casts = glass === null && things.some((thing) => thing.casts);
  return (
    <instancedMesh
      ref={mesh}
      args={[part.geometry, glass ?? part.material, Math.max(1, partsCount(things))]}
      castShadow={casts}
      receiveShadow={glass === null}
      frustumCulled={false}
    />
  );
});

/** How many instances these things stand as: each part of a thing in rows. */
const partsCount = (things: readonly ObjectShown[]) =>
  things.reduce((sum, thing) => sum + thing.parts.length, 0);

/** A unit shape's own size: each plain thing stretches it to its width, height and depth. */
const METRE = 1;
const UNIT = { width: METRE, depth: METRE, height: METRE } as const;

/**
 * The plain shapes: every box and every round one instanced mesh each per look, so a design full
 * of plain things costs a few draw calls (the draw plan's count); a neighbour's block on its
 * outline is its own shape.
 */
function PlainShapes({
  things,
  glass,
  plain,
}: {
  things: readonly ObjectShown[];
  glass: Material;
  plain: Material;
}) {
  const box = useMemo(() => new BoxGeometry(1, 1, 1).translate(0, HALF, 0), []);
  const round = useMemo(
    () => new CylinderGeometry(HALF, HALF, 1, ROUND_SIDES).translate(0, HALF, 0),
    [],
  );
  useEffect(
    () => () => {
      box.dispose();
      round.dispose();
    },
    [box, round],
  );
  const blocks = things.filter((thing) => thing.outline !== null);
  const sets = (['box', 'round'] as const).flatMap((form) =>
    (['real', 'glass'] as const).map((look) => ({
      key: `${form}:${look}`,
      geometry: form === 'round' ? round : box,
      look,
      things: things
        .filter(
          (thing) => thing.outline === null && (thing.form === 'round') === (form === 'round'),
        )
        .filter((thing) => thing.look === look)
        .map((thing) => ({ ...thing, modelSize: UNIT })),
    })),
  );
  return (
    <>
      {sets.map((set) =>
        set.things.length === 0 ? null : (
          <PartInstances
            key={set.key}
            part={{ geometry: set.geometry, material: plain }}
            things={set.things}
            glass={set.look === 'glass' ? glass : null}
          />
        ),
      )}
      {blocks.map((thing) => (
        <PlainThing
          key={thing.id}
          thing={thing}
          glass={thing.look === 'glass' ? glass : null}
          plain={plain}
        />
      ))}
    </>
  );
}

/** A plain box, round or neighbour's block: shade, not looks. */
function PlainThing({
  thing,
  glass,
  plain,
}: {
  thing: ObjectShown;
  glass: Material | null;
  plain: Material;
}) {
  const geometry = useMemo(() => {
    if (thing.outline !== null) {
      const shape = new Shape().setFromPoints(
        thing.outline.map((p) => new Vector2(p.east, p.north)),
      );
      return new ExtrudeGeometry(shape, { depth: thing.height, bevelEnabled: false });
    }
    return thing.form === 'round'
      ? new CylinderGeometry(HALF, HALF, 1, ROUND_SIDES).translate(0, HALF, 0)
      : new BoxGeometry(1, 1, 1).translate(0, HALF, 0);
  }, [thing.outline, thing.height, thing.form]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (thing.outline !== null) {
    // The outline lies on the ground's plan: x east, y north, lifted up z; turned to stand on y.
    return (
      <mesh
        geometry={geometry}
        material={glass ?? plain}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, thing.footM, 0]}
        castShadow={thing.casts}
        receiveShadow
      />
    );
  }
  return (
    <mesh
      geometry={geometry}
      material={glass ?? plain}
      position={[thing.at.east, thing.footM, -thing.at.north]}
      rotation={[0, (-thing.turnDeg * Math.PI) / DEGREES, 0]}
      scale={[thing.width, thing.height, thing.depth]}
      castShadow={thing.casts}
      receiveShadow
    />
  );
}

/** The things of the Objects step, drawn inside the scene's scale tween. */
export const StudioObjects = memo(function StudioObjects({
  things,
  palette,
  sunLabel,
  lengths,
  openLength,
  guides,
  guidesUpM,
}: {
  things: readonly ObjectShown[];
  palette: ThemePalette;
  /** With the Sun on, the picked thing's share of its roof's yearly sun (frame 14). */
  sunLabel: TranslatedText | null;
  /** The lengths to the two nearest sides of the thing in hand (frames 7, 10). */
  lengths: readonly ObjectLengthInScene[];
  /** A tap on a length opens its box; `null` for a reader. */
  openLength: ((side: number) => void) | null;
  /** The walls and edges the thing in hand is pulled flush to, drawn at its foot. */
  guides: readonly GuideSpan[];
  guidesUpM: number;
}) {
  const glass = useGlass(palette);
  const plain = useMemo(
    () => new MeshStandardMaterial({ color: palette['scene-wall'], roughness: 0.9 }),
    [palette],
  );
  useEffect(() => () => plain.dispose(), [plain]);
  const groups = useMemo(() => {
    const byFile = new Map<string, ObjectShown[]>();
    for (const thing of things) {
      if (thing.model === null || !(thing.drawn in LEVEL)) continue;
      const file = modelFileOf(thing.model, LEVEL[thing.drawn as keyof typeof LEVEL]);
      const key = `${file}#${thing.look}`;
      byFile.set(key, [...(byFile.get(key) ?? []), thing]);
    }
    return byFile;
  }, [things]);
  const files = useMemo(
    () => [...new Set([...groups.keys()].map((key) => key.split('#')[0] ?? ''))],
    [groups],
  );
  const { come: parts, failed } = useModelParts(files);
  // A thing whose model could not be read is still drawn: as its plain box.
  const fileOf = (thing: ObjectShown) =>
    thing.model === null || !(thing.drawn in LEVEL)
      ? null
      : modelFileOf(thing.model, LEVEL[thing.drawn as keyof typeof LEVEL]);
  const plainThings = things.filter((thing) => {
    const file = fileOf(thing);
    return thing.model === null || thing.drawn === 'box' || (file !== null && failed.has(file));
  });
  return (
    <group>
      {[...groups].map(([key, group]) => {
        const [file = '', look] = key.split('#');
        const model = parts.get(file);
        return model?.map((part, i) => (
          <PartInstances
            // biome-ignore lint/suspicious/noArrayIndexKey: a model's parts keep their order
            key={`${key}:${i}`}
            part={part}
            things={group}
            glass={look === 'glass' ? glass : null}
          />
        ));
      })}
      <PlainShapes things={plainThings} glass={glass} plain={plain} />
      {things.map((thing) =>
        thing.ring === null ? null : (
          <Ring key={`ring:${thing.id}`} thing={thing} palette={palette} />
        ),
      )}
      <ThingMarks {...{ things, palette, sunLabel, lengths, openLength, guides, guidesUpM }} />
    </group>
  );
});
