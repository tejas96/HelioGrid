'use client';
import type { SteelDrawn, SteelPartsDrawn } from '@heliogrid/data/react';
import { STEEL_DRAW } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { type RootState, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef } from 'react';
import {
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Material,
  MathUtils,
  MeshStandardMaterial,
  type PerspectiveCamera,
} from 'three';
import { type RowLooks, rowLooksOf, sameLooks } from './steel-detail';
import { FAMILIES, fill, roomsOf, type SteelMeshes, shapesOf } from './steel-fill';
import { rowMiddlesOf } from './steel-meshes';
import { castDepthOf } from './sun-shadow-filter';

/**
 * The steel under the panels in the scene (`T-M05-005`, §12): one instanced mesh for each section, its
 * true shape stretched to each bar; a plain box for the bars too small to show their shape; one mesh
 * for each kind of small part. Which tables show their true shape is chosen four times a second from
 * how wide a bar stands on the screen, the nearest first under a cap. The offer stands in blue glass
 * and rises from the floor once; the steel chosen is zinc and casts its shadow while the sun does.
 * A finger finds a part by the maths on the screen, never by these meshes.
 */

/** How often the looks are chosen again, in ms. */
const MS_A_SECOND = 1_000;
const LOOK_EVERY_MS = MS_A_SECOND / STEEL_DRAW.looksPerSecond;
const { riseM: RISE_M, riseMs: RISE_MS } = STEEL_DRAW;
/** The offer's glass: the steel to come shows through it, and so do the panels over it. */
const OFFER_OPACITY = 0.6;
/** The zinc's shine: a little, so the light zinc stays light where nothing mirrors in it. */
const ZINC_METALNESS = 0.15;
/** The field of view a camera has where it says none, in degrees. */
const FIELD_DEG = 50;
const untouched = () => null;
/** The rise slows to a stop: fast at first, as a thing set down. */
const EASE_POWER = 3;
const easedOut = (t: number): number => 1 - (1 - t) ** EASE_POWER;

function useSteelMaterials(palette: ThemePalette, offer: boolean) {
  const made = useMemo(() => {
    const zinc = offer
      ? new MeshStandardMaterial({
          color: palette['scene-panel-offer'],
          transparent: true,
          opacity: OFFER_OPACITY,
          depthWrite: false,
          roughness: 0.35,
          metalness: 0.1,
        })
      : new MeshStandardMaterial({
          color: palette['scene-steel'],
          roughness: 0.55,
          // The scene has no sky map for a metal to mirror: much metalness only darkens the zinc.
          metalness: ZINC_METALNESS,
        });
    const block = offer
      ? zinc
      : new MeshStandardMaterial({ color: palette['scene-roof-concrete'], roughness: 0.95 });
    return { zinc, block, depth: castDepthOf() };
  }, [palette, offer]);
  useEffect(
    () => () => {
      for (const material of new Set([made.zinc, made.block, made.depth])) material.dispose();
    },
    [made],
  );
  return made;
}

/** One mesh, as many as its list may hold; filled by the looks, never by React. */
function Holder({
  geometry,
  material,
  room,
  shadows,
  depth,
  holder,
}: {
  geometry: BufferGeometry;
  material: Material;
  room: number;
  shadows: boolean;
  depth: Material;
  holder: (mesh: InstancedMesh | null) => void;
}) {
  if (room === 0) return null;
  return (
    <instancedMesh
      key={room}
      ref={holder}
      args={[undefined, undefined, room]}
      geometry={geometry}
      material={material}
      castShadow={shadows}
      receiveShadow={shadows}
      customDepthMaterial={depth}
      raycast={untouched}
      frustumCulled={false}
    />
  );
}

export const StudioSteel = memo(function StudioSteel({
  drawn,
  palette,
  still,
  share = 1,
}: {
  drawn: SteelDrawn;
  palette: ThemePalette;
  /** The device asks for less motion: the offer fades in where it stands. */
  still: boolean;
  /** This layer's share of the steel's triangles, where two layers of steel are drawn at once. */
  share?: number;
}) {
  const { made, families, look, rise } = drawn;
  const offer = look === 'offer';
  const shapes = useMemo(() => (made === null ? null : shapesOf(made, families)), [made, families]);
  useEffect(
    () => () => {
      if (shapes === null) return;
      for (const shape of [...shapes.sections, shapes.plain, ...Object.values(shapes.spots)])
        shape.dispose();
    },
    [shapes],
  );
  const materials = useSteelMaterials(palette, offer);
  const rooms = useMemo(() => (made === null ? null : roomsOf(made, families)), [made, families]);
  const middles = useMemo(() => (made === null ? [] : rowMiddlesOf(made)), [made]);
  const meshes = useRef<SteelMeshes>({ sections: [], plain: null, spots: {} });
  const shown = useRef<{ looks: RowLooks | null; at: number; of: SteelPartsDrawn | null }>({
    looks: null,
    at: 0,
    of: null,
  });
  const group = useRef<Group>(null);
  const risen = useRef<{ key: string | null; from: number }>({ key: null, from: 0 });
  const invalidate = useThree((state) => state.invalidate);
  const height = useThree((state) => state.size.height);
  const later = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (later.current !== null) window.clearTimeout(later.current);
    },
    [],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new steel or a new size is chosen again at once
  useEffect(() => {
    shown.current = { looks: null, at: 0, of: null };
    invalidate();
  }, [made, height, share, invalidate]);

  /**
   * Choose each table's look again, at most four times a second; fill the meshes where it changed. A
   * choice skipped for that pace asks for a frame when the pace allows it: the camera may have stopped.
   */
  const chooseLooks = (state: RootState, now: number) => {
    if (made === null || shapes === null) return;
    const since = now - shown.current.at;
    if (shown.current.of === made && since < LOOK_EVERY_MS) {
      later.current ??= window.setTimeout(() => {
        later.current = null;
        state.invalidate();
      }, LOOK_EVERY_MS - since);
      return;
    }
    const camera = state.camera as PerspectiveCamera;
    const field = MathUtils.degToRad((camera.fov ?? FIELD_DEG) / 2);
    const pxPerUnit = state.size.height / Math.tan(field);
    const eye = { at: camera.position, pxPerUnit };
    const looks = rowLooksOf(middles, shapes.rowCost, eye, share);
    if (shown.current.of !== made || !sameLooks(shown.current.looks, looks)) {
      fill(made, families, looks, meshes.current);
      state.invalidate();
    }
    shown.current = { looks, at: now, of: made };
  };
  /** The offer rises from the floor once, then stands; with less motion it only fades in. */
  const riseOnce = (state: RootState, now: number) => {
    const at = group.current;
    if (at === null) return;
    if (!offer || rise === null) {
      at.position.y = 0;
      return;
    }
    if (risen.current.key !== rise) risen.current = { key: rise, from: now };
    const t = Math.min(1, (now - risen.current.from) / RISE_MS);
    const eased = easedOut(t);
    at.position.y = still ? 0 : -RISE_M * (1 - eased);
    materials.zinc.opacity = OFFER_OPACITY * eased;
    if (t < 1) state.invalidate();
  };
  useFrame((state) => {
    const now = state.clock.elapsedTime * MS_A_SECOND;
    chooseLooks(state, now);
    riseOnce(state, now);
  });

  if (made === null || shapes === null || rooms === null) return null;
  const solid = !offer;
  const plainRoom = made.bars.count;
  return (
    <group ref={group} name="steel">
      {shapes.sections.map((geometry, size) => (
        <Holder
          key={geometry.uuid}
          geometry={geometry}
          material={materials.zinc}
          room={rooms.sections[size] ?? 0}
          shadows={solid}
          depth={materials.depth}
          holder={(mesh) => {
            meshes.current.sections[size] = mesh;
          }}
        />
      ))}
      <Holder
        geometry={shapes.plain}
        material={materials.zinc}
        room={plainRoom}
        shadows={solid}
        depth={materials.depth}
        holder={(mesh) => {
          meshes.current.plain = mesh;
        }}
      />
      {FAMILIES.map((family) => (
        <Holder
          key={family}
          geometry={shapes.spots[family]}
          material={family === 'block' ? materials.block : materials.zinc}
          room={rooms.spots[family]}
          shadows={solid}
          depth={materials.depth}
          holder={(mesh) => {
            meshes.current.spots[family] = mesh;
          }}
        />
      ))}
    </group>
  );
});
