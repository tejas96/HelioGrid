'use client';
import type { SteelDrawn } from '@heliogrid/data/react';
import type { ModelPoint } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { memo, useEffect, useMemo } from 'react';
import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  MeshBasicMaterial,
} from 'three';
import { sceneAt } from './scene-point';

/**
 * What the floor keeps of the kind being tapped (`T-M05-005`, `R09`, `R13`, `R15`, `E32`): a dot on the
 * roof for each drain, beam, rib or lap tapped, a line for each slab joint or house end, and the first
 * tap of a line, fainter, until its second. Drawn over everything, as marks on the picture are.
 */

/** Over the floor by this much, so a mark never sinks into it. */
const OVER_M = 0.03;
const DOT_M = 0.12;
const DOT_SEGMENTS = 16;
const WAITS_OPACITY = 0.55;
/** Over the steel and the glass. */
const MARK_ORDER = 9;
const XYZ = 3;

const placed = ({ east, north, up }: ModelPoint) => sceneAt(east, north, up + OVER_M);

export const StudioSteelTapMarks = memo(function StudioSteelTapMarks({
  taps,
  palette,
}: {
  taps: SteelDrawn['taps'];
  palette: ThemePalette;
}) {
  const color = palette['scene-mark'];
  const kept = useMemo(
    () => new MeshBasicMaterial({ color, depthTest: false, transparent: true }),
    [color],
  );
  const waiting = useMemo(
    () =>
      new MeshBasicMaterial({
        color,
        depthTest: false,
        transparent: true,
        opacity: WAITS_OPACITY,
      }),
    [color],
  );
  const lineLook = useMemo(
    () => new LineBasicMaterial({ color, depthTest: false, transparent: true }),
    [color],
  );
  const lines = useMemo(() => {
    if (taps === null || taps.lines.length === 0) return null;
    const shape = new BufferGeometry();
    const xyz = taps.lines.flatMap(([a, b]) => [...placed(a), ...placed(b)]);
    shape.setAttribute('position', new Float32BufferAttribute(xyz, XYZ));
    return shape;
  }, [taps]);
  useEffect(() => () => lines?.dispose(), [lines]);
  useEffect(
    () => () => {
      kept.dispose();
      waiting.dispose();
      lineLook.dispose();
    },
    [kept, waiting, lineLook],
  );
  if (taps === null) return null;
  return (
    <group name="steel-taps" renderOrder={MARK_ORDER}>
      {taps.points.map((point) => (
        <mesh
          key={`${point.east},${point.north}`}
          position={placed(point)}
          material={kept}
          renderOrder={MARK_ORDER}
        >
          <sphereGeometry args={[DOT_M, DOT_SEGMENTS, DOT_SEGMENTS / 2]} />
        </mesh>
      ))}
      {taps.waits === null ? null : (
        <mesh position={placed(taps.waits)} material={waiting} renderOrder={MARK_ORDER}>
          <sphereGeometry args={[DOT_M, DOT_SEGMENTS, DOT_SEGMENTS / 2]} />
        </mesh>
      )}
      {lines === null ? null : (
        <lineSegments geometry={lines} material={lineLook} renderOrder={MARK_ORDER} />
      )}
    </group>
  );
});
