'use client';
import type { PanelsDrawn } from '@heliogrid/data/react';
import type { ModelPoint } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import type { ThemePalette } from '@heliogrid/theme';
import { ShellGlyph } from '@heliogrid/ui';
import { Html, Line } from '@react-three/drei';
import { memo, type RefObject, useMemo } from 'react';

/**
 * Round each row in hand beside the first one (`T-M05-004`, S31), all in one draw however many they are;
 * the area drawn for the panels that are added (S32); and the rows a person moved, which stay while a new
 * layout is on offer (S29).
 */

/** In the top view everything lies on the map, this much over the panels. */
const FLAT_UP_M = 0.07;
const OUTLINE_PX = 3;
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
      {sides.length === 0 ? null : (
        <Line
          // The library keeps the first size of its buffer: another number of sides is another line.
          key={sides.length}
          points={sides}
          segments
          color={palette['scene-line']}
          lineWidth={OUTLINE_PX}
          depthTest={false}
          renderOrder={ORDER}
        />
      )}
      {area === null || first === undefined ? null : (
        <Line
          points={[...area, first].map((corner) => placed(corner, flat))}
          color={palette['scene-line']}
          lineWidth={AREA_PX}
          dashed
          dashSize={DASH_M}
          gapSize={DASH_GAP_M}
          depthTest={false}
          renderOrder={ORDER}
        />
      )}
      {stays.map((at) => (
        <Html
          key={`${at.east}:${at.north}`}
          position={placed(at, flat)}
          center
          portal={layer as RefObject<HTMLElement>}
          zIndexRange={MARK_Z}
        >
          <span className="hg-panels-stays" data-short={stays.length > NAMED_UP_TO}>
            <ShellGlyph name="lock" size="xs" tone="current" />
            {stays.length > NAMED_UP_TO ? null : words.movedByYou}
          </span>
        </Html>
      ))}
    </>
  );
});
