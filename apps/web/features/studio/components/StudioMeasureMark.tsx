'use client';
import type { GroundPoint } from '@heliogrid/domain';
import type { ThemePalette } from '@heliogrid/theme';
import { Html, Line } from '@react-three/drei';
import type { MeasureInScene } from './objects-bar-note';
import { StudioLengthLabel } from './StudioLengthLabel';
import { lengthLook } from './StudioObjectMarks';

/** A tick across each of Measure's points, this long, so a first tap shows where it fell. */
const MEASURE_TICK_M = 0.3;

/**
 * Measure (the POC's Dist): a tick at each tap, the line between two, and its length at the line's
 * middle as a side's length is written; only read, never a control.
 */
export function MeasureMark({
  measure,
  upM,
  palette,
}: {
  measure: MeasureInScene | null;
  upM: number;
  palette: ThemePalette;
}) {
  if (measure === null) return null;
  const up = upM + lengthLook.liftM;
  const at = (p: GroundPoint): [number, number, number] => [p.east, up, -p.north];
  const [from, to] = measure.points;
  return (
    <group>
      {measure.points.map((p) => (
        <Line
          key={`${p.east}:${p.north}`}
          points={[
            [p.east - MEASURE_TICK_M, up, -p.north],
            [p.east + MEASURE_TICK_M, up, -p.north],
          ]}
          color={palette['scene-line']}
          lineWidth={lengthLook.widthPx}
          depthTest={false}
          renderOrder={lengthLook.order}
        />
      ))}
      {from === undefined || to === undefined ? null : (
        <>
          <Line
            points={[at(from), at(to)]}
            color={palette['scene-line']}
            lineWidth={lengthLook.widthPx}
            depthTest={false}
            renderOrder={lengthLook.order}
          />
          <Html
            position={[(from.east + to.east) / 2, up, -(from.north + to.north) / 2]}
            center
            zIndexRange={[...lengthLook.z]}
          >
            {measure.text === null ? null : (
              <StudioLengthLabel text={measure.text} kind="traced" live onOpen={null} />
            )}
          </Html>
        </>
      )}
    </group>
  );
}
