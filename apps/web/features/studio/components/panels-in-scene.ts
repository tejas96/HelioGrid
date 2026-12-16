'use client';
import type { PanelsDrawn, SteelDrawn, StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { type RefObject, useMemo, useRef } from 'react';
import type { MarkBox } from './row-handle-place';
import type { RowMarksFacts } from './row-marks-layer';
import type { SteelMarksHandle } from './StudioSteelMarks';
import type { WalkHandlesFeed } from './StudioSteelWalkways';
import type { SceneScreen } from './scene-screen';
import { type SteelInScene, useSteelInScene } from './steel-in-scene';

/**
 * The Panels step as the scene takes it: what it draws, and what the marks round a row say and do; and
 * the steel under the panels (`T-M05-005`), which turns them to glass in its own step.
 */
export interface PanelsInScene {
  readonly drawn: PanelsDrawn;
  readonly steel: SteelDrawn;
  readonly marks: Pick<RowMarksFacts, 'units' | 'words' | 'moves' | 'layer' | 'wordsAt'> & {
    /** A share of the sun in whole percent, in words. */
    readonly saySun: (percent: number) => string;
  };
  /** The sizes on the steel, which hear each frame where the view stands; and the picked bars. */
  readonly sizes: {
    readonly handle: RefObject<SteelMarksHandle | null>;
    readonly bars: readonly number[];
    readonly spots: readonly number[];
    readonly screen: SceneScreen;
  };
  /** A view of the steel: how it draws the panels and the steel, its marks, and the camera it takes over. */
  readonly views: SteelInScene;
  /** The walkways' ends and corners over the 3D, which hear each frame where the view stands. */
  readonly walks: RefObject<WalkHandlesFeed | null>;
}

const NO_BARS: readonly number[] = [];

export function usePanelsInScene(
  studio: StudioScreen,
  canvasWords: StudioCanvasWords,
  /** Where the marks are drawn: over the roof's own lines. */
  layer: RowMarksFacts['layer'],
): PanelsInScene {
  const { panels, panelsDrawn: drawn, steelDrawn: steel, units, steel: step } = studio;
  const { screenProjector: screen } = studio;
  const words = canvasWords.panel;
  const { rowMoves: moves } = panels;
  const format = useFormat();
  const wordsAt = useRef<readonly MarkBox[]>([]);
  const marks = useMemo(
    () => ({
      ...{ units, words, moves, layer, wordsAt },
      saySun: (percent: number) => words.sunSaid(words.sunShare(format.number(percent))),
    }),
    [units, words, moves, layer, format],
  );
  const handle = useRef<SteelMarksHandle>(null);
  // The picked part, or the rows lit and picked in All steel (`E11`, `E12`), in the studio blue.
  const lit = step.hand.lit;
  const bars = lit.length > 0 ? lit : (step.sizes?.part?.bars ?? NO_BARS);
  // A picked small part — a long bar's join — stands in the studio blue too.
  const spots = lit.length > 0 ? NO_BARS : (step.sizes?.part?.spots ?? NO_BARS);
  const sizes = useMemo(() => ({ handle, bars, spots, screen }), [bars, spots, screen]);
  const views = useSteelInScene(studio, canvasWords);
  const walks = useRef<WalkHandlesFeed>(null);
  return useMemo(
    () => ({ drawn, steel, marks, sizes, views, walks }),
    [drawn, steel, marks, sizes, views],
  );
}
