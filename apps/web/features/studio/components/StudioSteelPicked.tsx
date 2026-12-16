'use client';
import type { SteelPartsDrawn } from '@heliogrid/data/react';
import { pointOf } from '@heliogrid/domain/studio-kernel';
import type { ThemePalette } from '@heliogrid/theme';
import { useFrame, useThree } from '@react-three/fiber';
import { memo, type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  type InstancedMesh,
  type Matrix4,
  MeshBasicMaterial,
  type PerspectiveCamera,
  type Vector3,
} from 'three';
import { sceneVectorAt } from './scene-point';
import { cameraPoseOf, type SceneScreen, screenOfFrame } from './scene-screen';
import { boxLeastMOf, type SteelEye, steelEyeOf } from './steel-detail';
import type { SteelMarksHandle } from './steel-marks-tap';
import { barMatrixOf, plainBarOf, rowMiddlesOf } from './steel-meshes';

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

/**
 * A bar drawn in the studio blue: a little wider than its own section, so it shows over the zinc —
 * and than `leastM`, the width a far table's plain box is drawn at, or the blue sinks inside it.
 */
export function pickedBarMatrix(made: SteelPartsDrawn, bar: number, leastM = 0): Matrix4 {
  const section = made.sizes[made.bars.size[bar] as number];
  const across = (millimetres: number) => Math.max(millimetres / MM, leastM) * GROW + ROUND_M;
  return barMatrixOf(made, bar, across(section?.b ?? THIN_MM), across(section?.h ?? THIN_MM));
}

/** A table's least width from this eye: its plain box's. */
export function tableLeastOf(middles: readonly Vector3[], table: number, eye: SteelEye): number {
  const middle = middles[table];
  return middle === undefined ? 0 : boxLeastMOf(middle.distanceTo(eye.at), eye);
}

/**
 * Each lit bar's least width from this eye: its table's plain box's, worked out once a table and kept
 * in `byTable`, so a caller can tell later whether the eye has moved a table's width on.
 */
export function barLeastOf(
  made: SteelPartsDrawn,
  middles: readonly Vector3[],
  eye: SteelEye,
  byTable: Map<number, number>,
): (bar: number) => number {
  return (bar) => {
    const table = made.bars.row[bar] as number;
    let least = byTable.get(table);
    if (least === undefined) {
      least = tableLeastOf(middles, table, eye);
      byTable.set(table, least);
    }
    return least;
  };
}

const leastsOf = (
  made: SteelPartsDrawn,
  shown: readonly number[],
  middles: readonly Vector3[],
  eye: SteelEye,
): Float32Array => Float32Array.from(shown, barLeastOf(made, middles, eye, new Map()));

const sameLeasts = (a: Float32Array | null, b: Float32Array): boolean =>
  a !== null && a.length === b.length && a.every((least, i) => least === b[i]);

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
  const middles = useMemo(() => (made === null ? [] : rowMiddlesOf(made)), [made]);
  const shown = useMemo(
    () => (made === null ? [] : bars.filter((bar) => bar < made.bars.count)),
    [made, bars],
  );
  const mesh = useRef<InstancedMesh>(null);
  const laid = useRef<Float32Array | null>(null);
  /** Lay each lit bar round the width its table is drawn at from where the camera stands now. */
  const lay = (always: boolean) => {
    const held = mesh.current;
    if (held === null || made === null) return;
    const eye = steelEyeOf(camera as PerspectiveCamera, size.height);
    const leasts = leastsOf(made, shown, middles, eye);
    if (!always && sameLeasts(laid.current, leasts)) return;
    laid.current = leasts;
    shown.forEach((bar, i) => {
      held.setMatrixAt(i, pickedBarMatrix(made, bar, leasts[i]));
    });
    held.instanceMatrix.needsUpdate = true;
    invalidate();
  };
  useFrame(() => {
    handle.current?.frame(screenOfFrame(screen, camera, size), size, cameraPoseOf(camera));
    // A far table's boxes widen in steps as the camera goes out: the blue widens with them.
    lay(false);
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
  // The room is the count alone: a new count is a new mesh, its matrices laid again with the new list.
  const room = shown.length;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pick or new steel lays the blue again
  useLayoutEffect(() => lay(true), [made, shown]);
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
              position={sceneVectorAt(...pointOf(made.spots.at, spot))}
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
