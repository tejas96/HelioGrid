'use client';
import type { PanelsDrawn, StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useFormat } from '@heliogrid/ui';
import { useMemo, useRef } from 'react';
import type { MarkBox } from './row-handle-place';
import type { RowMarksFacts } from './row-marks-layer';

/** The Panels step as the scene takes it: what it draws, and what the marks round a row say and do. */
export interface PanelsInScene {
  readonly drawn: PanelsDrawn;
  readonly marks: Pick<RowMarksFacts, 'units' | 'words' | 'moves' | 'layer' | 'wordsAt'> & {
    /** A share of the sun in whole percent, in words. */
    readonly saySun: (percent: number) => string;
  };
}

export function usePanelsInScene(
  { panels, panelsDrawn: drawn, units }: StudioScreen,
  { panel: words }: StudioCanvasWords,
  /** Where the marks are drawn: over the roof's own lines. */
  layer: RowMarksFacts['layer'],
): PanelsInScene {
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
  return useMemo(() => ({ drawn, marks }), [drawn, marks]);
}
