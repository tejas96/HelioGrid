'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { PanelsDrawn } from '@heliogrid/data/react';
import type { ModelPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ThemePalette } from '@heliogrid/theme';
import { ShellGlyph } from '@heliogrid/ui';
import { Html, Line } from '@react-three/drei';
import { memo, type RefObject, useMemo, useRef } from 'react';
import { pickedLines } from './picked-lines';
import { besideRow } from './row-handle-place';

/**
 * Round each row in hand beside the first one (`T-M05-004`, S31), all in one draw however many they are;
 * the area drawn for the panels that are added (S32); and the rows a person moved, which stay while a new
 * layout is on offer (S29).
 */

/** In the top view everything lies on the map, this much over the panels. */
const FLAT_UP_M = 0.07;
const AREA_PX = 2;
const DASH_M = 0.35;
const DASH_GAP_M = 0.25;
const ORDER = 9;
const MARK_Z: [number, number] = [2, 0];
/** Past so many rows each keeps its lock alone: words over every row would hide the roof. */
const NAMED_UP_TO = 3;

const placed = (at: ModelPoint, flat: boolean): [number, number, number] => [
  at.east,
  flat ? FLAT_UP_M : at.up,
  -at.north,
];

export const StudioRowsPicked = memo(function StudioRowsPicked({
  picked,
  area,
  flat,
  palette,
  stays,
  words,
  layer,
}: Pick<PanelsDrawn, 'picked' | 'area' | 'stays'> & {
  flat: boolean;
  palette: ThemePalette;
  words: StudioCanvasWords['panel'];
  layer: RefObject<HTMLDivElement | null>;
}) {
  const sides = useMemo(
    () =>
      picked.flatMap((ring) =>
        ring.flatMap((corner, i) => [
          placed(corner, flat),
          placed(ring[(i + 1) % ring.length] as ModelPoint, flat),
        ]),
      ),
    [picked, flat],
  );
  const [first] = area ?? [];
  return (
    <>
      {(sides.length === 0 ? [] : pickedLines(palette)).map(({ colour, wide }) => (
        <Line
          // The library keeps the first size of its buffer: another number of sides is another line.
          key={`${colour}${sides.length}`}
          points={sides}
          segments
          color={colour}
          lineWidth={wide}
          depthTest={false}
          transparent
          renderOrder={ORDER}
        />
      ))}
      {area === null || first === undefined ? null : (
        <Line
          points={[...area, first].map((corner) => placed(corner, flat))}
          color={palette['scene-line']}
          lineWidth={AREA_PX}
          dashed
          dashSize={DASH_M}
          gapSize={DASH_GAP_M}
          depthTest={false}
          transparent
          renderOrder={ORDER}
        />
      )}
      {stays?.rows.map((ring) => (
        <StayMark
          key={`${ring[0]?.east}:${ring[0]?.north}`}
          ring={ring.map((corner) => placed(corner, flat))}
          from={placed(stays.from, flat)}
          word={stays.rows.length > NAMED_UP_TO ? null : words.movedByYou}
          layer={layer}
        />
      ))}
    </>
  );
});

/** A row a person moved, named beside it: the row itself stays in sight. */
function StayMark({
  ring,
  from,
  word,
  layer,
}: {
  ring: readonly (readonly [number, number, number])[];
  from: readonly [number, number, number];
  word: TranslatedText | null;
  layer: RefObject<HTMLDivElement | null>;
}) {
  const mark = useRef<HTMLSpanElement>(null);
  const [corner] = ring;
  if (corner === undefined) return null;
  return (
    <Html
      position={[...corner]}
      portal={layer as RefObject<HTMLElement>}
      zIndexRange={MARK_Z}
      calculatePosition={(el, camera, size) => {
        const { x, y, side } = besideRow(el, { ring, from }, camera, size);
        if (mark.current !== null) mark.current.dataset.side = side;
        return [x, y];
      }}
    >
      <span ref={mark} className="hg-panels-stays" data-short={word === null}>
        <ShellGlyph name="lock" size="xs" tone="current" />
        {word}
      </span>
    </Html>
  );
}
