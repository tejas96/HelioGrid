'use client';
import type { ObjectShown } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Line } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  type InstancedMesh,
  type Material,
  Matrix4,
  MeshStandardMaterial,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { type ModelPart, modelFileOf, useModelParts } from './object-models';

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
const BAND_OPACITY = 0.32;
const RING_GAP_M = 0.25;
const RING_LIFT_M = 0.05;
const RING_SIDES = 48;
/** A round's sides, a ring's dashes and a band's lift: small and quiet. */
const ROUND_SIDES = 32;
const RING_WIDTH_PX = 2;
const DASH_M = 0.35;
const DASH_GAP_M = 0.25;
const HALF = 0.5;
const DEGREES = 180;
const RING_ORDER = 4;
const BAND_ORDER = 3;

/** Where an instance stands: its place, its turn and its size against the model's own. */
function matrixOf(thing: ObjectShown): Matrix4 {
  const turn = new Quaternion().setFromAxisAngle(UP, (-thing.turnDeg * Math.PI) / DEGREES);
  const scale = new Vector3(
    thing.width / thing.modelSize.width,
    thing.height / thing.modelSize.height,
    thing.depth / thing.modelSize.depth,
  );
  return new Matrix4().compose(
    new Vector3(thing.at.east, thing.footM, -thing.at.north),
    turn,
    scale,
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
    for (const [i, thing] of things.entries()) node.setMatrixAt(i, matrixOf(thing));
    node.count = things.length;
    node.instanceMatrix.needsUpdate = true;
    node.computeBoundingSphere();
    invalidate();
  }, [things, invalidate]);
  const casts = glass === null && things.some((thing) => thing.casts);
  return (
    <instancedMesh
      ref={mesh}
      args={[part.geometry, glass ?? part.material, Math.max(1, things.length)]}
      castShadow={casts}
      receiveShadow={glass === null}
      frustumCulled={false}
    />
  );
});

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

/** A ring round a thing's foot: white when sure, amber dashes to check, blue when picked. */
function Ring({ thing, palette }: { thing: ObjectShown; palette: ThemePalette }) {
  const points = useMemo(() => {
    const radius = Math.max(thing.width, thing.depth) * HALF + RING_GAP_M;
    return Array.from({ length: RING_SIDES + 1 }, (_, i) => {
      const a = (2 * Math.PI * i) / RING_SIDES;
      return [
        thing.at.east + radius * Math.cos(a),
        thing.footM + RING_LIFT_M,
        -(thing.at.north + radius * Math.sin(a)),
      ] as [number, number, number];
    });
  }, [thing.at, thing.width, thing.depth, thing.footM]);
  const tone =
    thing.ring === 'picked'
      ? palette['scene-line']
      : thing.ring === 'check'
        ? palette['scene-sun-gold']
        : palette['scene-mark'];
  return (
    <Line
      points={points}
      color={tone}
      lineWidth={RING_WIDTH_PX}
      dashed={thing.ring === 'check'}
      dashSize={DASH_M}
      gapSize={DASH_GAP_M}
      depthTest={false}
      renderOrder={RING_ORDER}
    />
  );
}

/** The keep-clear gap round the picked thing, in its true shape: panels stay out of it. */
function KeepClearBand({ thing, palette }: { thing: ObjectShown; palette: ThemePalette }) {
  const gap = thing.keepClearM ?? 0;
  const geometry = useMemo(() => {
    const w = thing.width * HALF;
    const d = thing.depth * HALF;
    const outer = new Shape();
    outer
      .moveTo(-w - gap, -d - gap)
      .lineTo(w + gap, -d - gap)
      .lineTo(w + gap, d + gap)
      .lineTo(-w - gap, d + gap);
    const inner = new Path();
    inner.moveTo(-w, -d).lineTo(-w, d).lineTo(w, d).lineTo(w, -d);
    outer.holes.push(inner);
    return new ShapeGeometry(outer);
  }, [thing.width, thing.depth, gap]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (gap <= 0) return null;
  return (
    <mesh
      geometry={geometry}
      position={[thing.at.east, thing.footM + RING_LIFT_M * HALF, -thing.at.north]}
      rotation={[-Math.PI / 2, 0, (-thing.turnDeg * Math.PI) / DEGREES]}
      renderOrder={BAND_ORDER}
    >
      <meshBasicMaterial
        color={palette['scene-setback']}
        transparent
        opacity={BAND_OPACITY}
        depthWrite={false}
        side={DoubleSide}
      />
    </mesh>
  );
}

/** The things of the Objects step, drawn inside the scene's scale tween. */
export const StudioObjects = memo(function StudioObjects({
  things,
  palette,
}: {
  things: readonly ObjectShown[];
  palette: ThemePalette;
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
  const parts = useModelParts(files);
  const plainThings = things.filter((thing) => thing.model === null || thing.drawn === 'box');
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
      {plainThings.map((thing) => (
        <PlainThing
          key={thing.id}
          thing={thing}
          glass={thing.look === 'glass' ? glass : null}
          plain={plain}
        />
      ))}
      {things.map((thing) =>
        thing.ring === null ? null : (
          <Ring key={`ring:${thing.id}`} thing={thing} palette={palette} />
        ),
      )}
      {things.map((thing) =>
        thing.keepClearM === null ? null : (
          <KeepClearBand key={`band:${thing.id}`} thing={thing} palette={palette} />
        ),
      )}
    </group>
  );
});
