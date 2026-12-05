'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { ObjectShown } from '@heliogrid/data/react';
import type { ThemePalette } from '@heliogrid/theme';
import { Html, Line } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import { DoubleSide, Path, Shape, ShapeGeometry } from 'three';
import type { ObjectLengthInScene } from './objects-bar-note';
import { StudioLengthLabel } from './StudioLengthLabel';

/** The marks on the things in 3D (`T-M05-003`): rings, the keep-clear band, the Sun label. */

const RING_GAP_M = 0.25;
const RING_LIFT_M = 0.05;
const RING_SIDES = 48;
const RING_WIDTH_PX = 2;
const DASH_M = 0.35;
const DASH_GAP_M = 0.25;
const HALF = 0.5;
const DEGREES = 180;
const RING_ORDER = 4;
const BAND_ORDER = 3;
const BAND_OPACITY = 0.32;
/** The Sun label stands this far over the thing's top. */
const LABEL_LIFT_M = 0.6;

/** A ring round a thing's foot: white when sure, amber dashes to check, blue when picked. */
export function Ring({ thing, palette }: { thing: ObjectShown; palette: ThemePalette }) {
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
export function KeepClearBand({ thing, palette }: { thing: ObjectShown; palette: ThemePalette }) {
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

/** The Sun label on the picked thing, over its top. */
export function SunLabel({
  things,
  label,
}: {
  things: readonly ObjectShown[];
  label: TranslatedText | null;
}) {
  const picked = things.find((thing) => thing.ring === 'picked');
  if (label === null || picked === undefined) return null;
  return (
    <Html
      position={[picked.at.east, picked.footM + picked.height + LABEL_LIFT_M, -picked.at.north]}
      center
      zIndexRange={[2, 0]}
    >
      <span className="hg-studio-glass hg-studio-object-sun">{label}</span>
    </Html>
  );
}

/** A length's line stands this far over the thing's foot, clear of the roof's top. */
const LENGTH_LIFT_M = 0.08;
const LENGTH_WIDTH_PX = 2;
const LENGTH_ORDER = 5;
/** A length's figure sits over the Sun label's (2), under the page's own parts. */
const LENGTH_ABOVE = 3;
const LENGTH_Z: [number, number] = [LENGTH_ABOVE, 0];

/**
 * The lengths from the thing in hand to the two nearest sides (frames 7 and 10): a thin line from
 * its edge to the side, its figure at the line's middle, as the roof's own lengths are written.
 */
export function SideLengths({
  lengths,
  palette,
}: {
  lengths: readonly ObjectLengthInScene[];
  palette: ThemePalette;
}) {
  return lengths.map((length) => {
    const up = length.upM + LENGTH_LIFT_M;
    const from: [number, number, number] = [length.from.east, up, -length.from.north];
    const to: [number, number, number] = [length.to.east, up, -length.to.north];
    const middle: [number, number, number] = [(from[0] + to[0]) / 2, up, (from[2] + to[2]) / 2];
    return (
      <group key={length.side}>
        <Line
          points={[from, to]}
          color={palette['scene-line']}
          lineWidth={LENGTH_WIDTH_PX}
          depthTest={false}
          renderOrder={LENGTH_ORDER}
        />
        <Html position={middle} center zIndexRange={LENGTH_Z}>
          <StudioLengthLabel text={length.text} kind="traced" live />
        </Html>
      </group>
    );
  });
}
