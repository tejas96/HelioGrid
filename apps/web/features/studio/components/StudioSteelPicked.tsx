'use client';
import type { SteelPartsDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BoxGeometry, type InstancedMesh, type Matrix4, MeshBasicMaterial } from 'three';
import type { SteelMarksHandle } from './StudioSteelMarks';
import { sceneVectorAt } from './scene-point';
import { type SceneScreen, screenOfFrame } from './scene-screen';
import { barMatrixOf, plainBarOf } from './steel-meshes';

/**
 * The picked part in the studio blue (`T-M05-005`, `M06`), a little wider than its own bar so it shows
 * over the zinc; and each frame the scene draws, where the world falls on the screen, handed to the
 * sizes over the 3D (`StudioSteelMarks`) so they keep to the steel. Every picked or lit bar is one
 * instance of one mesh: All steel lighting every row of a factory roof is one draw, not thousands.
 */

/** The blue stands this much wider than the bar, and at least this far round it, in metres. */
const GROW = 1.3;
const ROUND_M = 0.008;
/** A bar with no section of its own is drawn this thick. */
const THIN_MM = 30;
const MM = 1_000;
/** Over the steel and the glass panels. */
const PICKED_ORDER = 8;
const untouched = () => null;

/** A bar drawn in the studio blue: a little wider than its own section, so it shows over the zinc. */
export function pickedBarMatrix(made: SteelPartsDrawn, bar: number): Matrix4 {
  const section = made.sizes[made.bars.size[bar] as number];
  const across = (millimetres: number) => (millimetres / MM) * GROW + ROUND_M;
  return barMatrixOf(made, bar, across(section?.b ?? THIN_MM), across(section?.h ?? THIN_MM));
}

/** A picked small part is drawn as a block this wide round it, so it shows over its own part. */
const SPOT_M = 0.09;

export const StudioSteelPicked = memo(function StudioSteelPicked({
  handle,
  made,
  bars,
  spots,
  screen,
  palette,
}: {
  /** The studio's maths for where a scene point falls on the screen. */
  screen: SceneScreen;
  handle: RefObject<SteelMarksHandle | null>;
  made: SteelPartsDrawn | null;
  /** The picked bars, and a picked small part, by their place in the maker's lists. */
  bars: readonly number[];
  spots: readonly number[];
  palette: ThemePalette;
}) {
  const camera = useThree((three) => three.camera);
  const size = useThree((three) => three.size);
  const invalidate = useThree((three) => three.invalidate);
  useFrame(() => {
    const now = screenOfFrame(screen, camera, size);
    handle.current?.frame(now, size, camera.position, camera.quaternion);
  });
  // A new pick draws at once; and the marks hear where the view stands.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pick or new steel asks for one frame
  useEffect(() => invalidate(), [bars, made, invalidate]);
  const shape = useMemo(() => plainBarOf(), []);
  const block = useMemo(() => new BoxGeometry(1, 1, 1), []);
  useEffect(() => () => block.dispose(), [block]);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: palette['scene-line'],
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    [palette],
  );
  useEffect(() => () => shape.dispose(), [shape]);
  useEffect(() => () => material.dispose(), [material]);
  const shown = useMemo(
    () => (made === null ? [] : bars.filter((bar) => bar < made.bars.count)),
    [made, bars],
  );
  const mesh = useRef<InstancedMesh>(null);
  // The room is the count alone: a new count is a new mesh, its matrices laid again with the new list.
  const room = shown.length;
  useLayoutEffect(() => {
    const held = mesh.current;
    if (held === null || made === null) return;
    shown.forEach((bar, i) => {
      held.setMatrixAt(i, pickedBarMatrix(made, bar));
    });
    held.instanceMatrix.needsUpdate = true;
    invalidate();
  }, [made, shown, invalidate]);
  const blocks = made === null ? [] : spots.filter((spot) => spot < made.spots.count);
  if (room === 0 && blocks.length === 0) return null;
  return (
    <>
      {made === null
        ? null
        : blocks.map((spot) => (
            <mesh
              key={spot}
              geometry={block}
              material={material}
              position={sceneVectorAt(...pointAt(made.spots.at, spot))}
              scale={[SPOT_M, SPOT_M, SPOT_M]}
              renderOrder={PICKED_ORDER}
              raycast={untouched}
            />
          ))}
      {room === 0 ? null : (
        <instancedMesh
          key={room}
          ref={mesh}
          name="steel-picked"
          args={[undefined, undefined, room]}
          geometry={shape}
          material={material}
          renderOrder={PICKED_ORDER}
          raycast={untouched}
          frustumCulled={false}
        />
      )}
    </>
  );
});

const XYZ = 3;

/** A point of the maker's list of points, three numbers each: east, north and up. */
export const pointAt = (list: ArrayLike<number>, i: number): [number, number, number] => [
  list[XYZ * i] ?? 0,
  list[XYZ * i + 1] ?? 0,
  list[XYZ * i + 2] ?? 0,
];
