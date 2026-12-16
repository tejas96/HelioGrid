'use client';
import type { SteelPartsDrawn } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, type RefObject, useEffect, useMemo } from 'react';
import { type Matrix4, MeshBasicMaterial } from 'three';
import type { SteelMarksHandle } from './StudioSteelMarks';
import { type SceneScreen, screenOfFrame } from './scene-screen';
import { barMatrixOf, plainBarOf } from './steel-meshes';

/**
 * The picked part in the studio blue (`T-M05-005`, `M06`), a little wider than its own bar so it shows
 * over the zinc; and each frame the scene draws, where the world falls on the screen, handed to the
 * sizes over the 3D (`StudioSteelMarks`) so they keep to the steel.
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

export const StudioSteelPicked = memo(function StudioSteelPicked({
  handle,
  made,
  bars,
  screen,
  palette,
}: {
  /** The studio's maths for where a scene point falls on the screen. */
  screen: SceneScreen;
  handle: RefObject<SteelMarksHandle | null>;
  made: SteelPartsDrawn | null;
  /** The picked bars, by their place in the maker's list. */
  bars: readonly number[];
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
  const matrices = useMemo(() => {
    if (made === null) return [];
    return bars.flatMap((bar) => (bar >= made.bars.count ? [] : [pickedBarMatrix(made, bar)]));
  }, [made, bars]);
  return (
    <group name="steel-picked">
      {matrices.map((matrix) => (
        <mesh
          key={matrix.elements.join()}
          geometry={shape}
          material={material}
          matrix={matrix}
          matrixAutoUpdate={false}
          renderOrder={PICKED_ORDER}
          raycast={untouched}
        />
      ))}
    </group>
  );
});
