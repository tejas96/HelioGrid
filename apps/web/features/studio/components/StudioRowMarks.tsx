'use client';
import type { ModelLine, RowInScene, RowMoves } from '@heliogrid/data/react';
import type { MeasurementSystem, ModelPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ThemePalette } from '@heliogrid/theme';
import { Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import { Html, Line } from '@react-three/drei';
import { memo, type ReactNode, type RefObject, useMemo, useRef } from 'react';
import { DoubleSide } from 'three';
import { handleOut } from './row-handle-place';
import { StudioLengthLabel } from './StudioLengthLabel';

/**
 * What stands round the row in hand (`T-M05-004`, S23 to S27), in the top view and in 3D: its outline,
 * the ends to pull, the knob to turn, its four distances, the lines that pull it, the − and + of its
 * panels, and the ground round what stopped it. A press on a handle is found by what it carries
 * (`data-row-grip`): the map's own press drags it (`rows-press.ts`).
 */

/** In the top view everything lies on the map, this much over the panels. */
const FLAT_UP_M = 0.07;
const OUTLINE_PX = 3;
const LENGTH_PX = 2;
const GUIDE_PX = 1.5;
const DASH_M = 0.35;
const DASH_GAP_M = 0.25;
const OUTLINE_ORDER = 9;
const LINE_ORDER = 10;
/** The marks stand over one another as they stand in the model, in a layer of their own. */
const MARK_Z: [number, number] = [2, 0];
/** The library asks for a ref that always holds a node: it reads it once a mark is drawn. */
const into = (layer: RowMarksFacts['layer']) => layer as RefObject<HTMLElement>;

export interface RowMarksFacts {
  readonly hand: RowInScene;
  readonly flat: boolean;
  readonly palette: ThemePalette;
  readonly units: MeasurementSystem;
  readonly words: StudioCanvasWords['panel'];
  readonly moves: RowMoves;
  /** The page's layer over the roof's own lines, which the marks are drawn into. */
  readonly layer: RefObject<HTMLDivElement | null>;
}

const placed = (at: ModelPoint, flat: boolean): [number, number, number] => [
  at.east,
  flat ? FLAT_UP_M : at.up,
  -at.north,
];

function Ring({
  corners,
  flat,
  colour,
  dashed = false,
}: {
  corners: readonly ModelPoint[];
  flat: boolean;
  colour: string;
  dashed?: boolean;
}) {
  const [first] = corners;
  if (first === undefined) return null;
  return (
    <Line
      points={[...corners, first].map((corner) => placed(corner, flat))}
      color={colour}
      lineWidth={dashed ? GUIDE_PX : OUTLINE_PX}
      dashed={dashed}
      dashSize={DASH_M}
      gapSize={DASH_GAP_M}
      depthTest={false}
      transparent
      renderOrder={OUTLINE_ORDER}
    />
  );
}

/** The panel that could stand there, as pale glass. */
const GHOST_OPACITY = 0.4;
function Ghost({
  corners,
  flat,
  colour,
}: {
  corners: readonly ModelPoint[];
  flat: boolean;
  colour: string;
}) {
  const at = useMemo(() => {
    const [a, b, c, d] = corners.map((corner) => placed(corner, flat));
    return new Float32Array([a, b, c, a, c, d].flatMap((point) => point ?? []));
  }, [corners, flat]);
  return (
    <mesh renderOrder={OUTLINE_ORDER}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[at, AXES]} />
      </bufferGeometry>
      <meshBasicMaterial
        color={colour}
        opacity={GHOST_OPACITY}
        side={DoubleSide}
        depthTest={false}
        transparent
      />
    </mesh>
  );
}
const AXES = 3;

/** The handles stand at least this far out from the row's edge, clear of it under a finger. */
const END_OUT_PX = 28;
const KNOB_OUT_PX = 40;

/** A handle out from the row, turned the way out on the screen where it points. */
function Handle({
  line,
  flat,
  leastPx,
  points = false,
  layer,
  children,
}: {
  line: ModelLine;
  flat: boolean;
  leastPx: number;
  /** It is an arrow: it points the way out. */
  points?: boolean;
  layer: RowMarksFacts['layer'];
  children: ReactNode;
}) {
  const turned = useRef<HTMLSpanElement>(null);
  const [edge, stand] = [placed(line[0], flat), placed(line[1], flat)];
  return (
    <Html
      position={stand}
      center
      portal={into(layer)}
      zIndexRange={MARK_Z}
      calculatePosition={(el, camera, size) => {
        const { x, y, way } = handleOut(el, [edge, stand], camera, size, leastPx);
        if (points && turned.current !== null) turned.current.style.rotate = `${way}rad`;
        return [x, y];
      }}
    >
      <span ref={turned} className="hg-row-handle">
        {children}
      </span>
    </Html>
  );
}

/** The two ends to pull and the knob to turn, with the way the row looks beside it. */
function Handles({ hand, flat, words, layer }: RowMarksFacts) {
  const format = useFormat();
  const { ends, knob } = hand;
  return (
    <>
      {ends === null
        ? null
        : (['first', 'last'] as const).map((end) => (
            <Handle
              key={end}
              line={ends[end]}
              flat={flat}
              leastPx={END_OUT_PX}
              layer={layer}
              points
            >
              <span className="hg-row-end" data-row-grip={end} data-object-mark aria-hidden="true">
                <ShellGlyph name="chevron-right" size="sm" tone="current" />
              </span>
            </Handle>
          ))}
      {knob === null ? null : (
        <Handle line={knob.line} flat={flat} leastPx={KNOB_OUT_PX} layer={layer}>
          <span className="hg-row-knob" aria-hidden="true">
            <span className="hg-studio-object-knob" data-row-grip="turn" data-object-mark>
              <ShellGlyph name="turn" size="sm" tone="current" />
            </span>
            <span className="hg-row-facing">
              {words.rowFacing(format.number(knob.turnDeg), knob.way)}
            </span>
          </span>
        </Handle>
      )}
    </>
  );
}

/** A distance's label stands at its line's middle, but never under a handle of the row. */
const LABEL_OUT_PX = 66;
const LABEL_WIDE_PX = 18;

/** Its four distances, each a press to type; and the lines that pulled it where it is. */
function Distances({ hand, flat, palette, units, words, moves, layer }: RowMarksFacts) {
  const format = useFormat();
  return (
    <>
      {hand.guides.map(([from, to]) => (
        <Line
          key={`${from.east},${from.north},${to.east}`}
          points={[placed(from, flat), placed(to, flat)]}
          color={palette['scene-line']}
          lineWidth={GUIDE_PX}
          dashed
          dashSize={DASH_M}
          gapSize={DASH_GAP_M}
          depthTest={false}
          transparent
          renderOrder={LINE_ORDER}
        />
      ))}
      {hand.distances.map(({ side, metres, line: [from, to] }) => {
        const text = format.roofLength(metres, units, false);
        const middle: ModelPoint = {
          east: (from.east + to.east) / 2,
          north: (from.north + to.north) / 2,
          up: (from.up + to.up) / 2,
        };
        return (
          <group key={side}>
            <Line
              points={[placed(from, flat), placed(to, flat)]}
              color={palette['scene-mark']}
              lineWidth={LENGTH_PX}
              depthTest={false}
              transparent
              renderOrder={LINE_ORDER}
            />
            <Html
              position={placed(middle, flat)}
              center
              portal={into(layer)}
              zIndexRange={MARK_Z}
              calculatePosition={(el, camera, size) => {
                const line = [placed(from, flat), placed(middle, flat)] as const;
                const [least, wide] = hand.ends === null ? [0, 0] : [LABEL_OUT_PX, LABEL_WIDE_PX];
                const { x, y } = handleOut(el, line, camera, size, least, wide);
                return [x, y];
              }}
            >
              <span data-object-mark className="hg-row-distance">
                <StudioLengthLabel
                  text={text}
                  kind="traced"
                  live
                  label={words.rowType(text)}
                  onOpen={() => moves.openSide(side)}
                />
              </span>
            </Html>
          </group>
        );
      })}
    </>
  );
}

/** − on each panel, + on each empty place and past each end where one more fits. */
function Spots({ hand, flat, palette, words, moves, layer }: RowMarksFacts) {
  return hand.spots.map(({ cell, at, filled, corners }) => (
    <group key={cell}>
      {filled ? null : (
        <>
          <Ghost corners={corners} flat={flat} colour={palette['scene-mark']} />
          <Ring corners={corners} flat={flat} colour={palette['scene-mark']} dashed />
        </>
      )}
      <Html position={placed(at, flat)} center portal={into(layer)} zIndexRange={MARK_Z}>
        <span data-object-mark>
          <Pressable
            className="hg-row-spot"
            accessibilityLabel={words.rowSpot(cell, filled)}
            ripple="none"
            onPress={() => moves.toggleSpot(cell)}
          >
            <span className="hg-row-spot-disc" data-filled={filled}>
              <ShellGlyph name={filled ? 'minus' : 'plus'} size="xs" tone="current" />
            </span>
          </Pressable>
        </span>
      </Html>
    </group>
  ));
}

export const StudioRowMarks = memo(function StudioRowMarks(facts: RowMarksFacts) {
  const { hand, flat, palette } = facts;
  return (
    <group name="row-in-hand">
      {hand.outline.map((corners, side) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a side is its place in the row
        <Ring key={side} corners={corners} flat={flat} colour={palette['scene-line']} />
      ))}
      {hand.stopAt === null ? null : (
        <Ring corners={hand.stopAt} flat={flat} colour={palette['scene-bad']} />
      )}
      <Handles {...facts} />
      <Distances {...facts} />
      <Spots {...facts} />
    </group>
  );
});
