'use client';
import type { PanelsDrawn, StudioScreen } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { useMemo } from 'react';
import type { RowMarksFacts } from './StudioRowMarks';

/** The Panels step as the scene takes it: what it draws, and what the marks round a row say and do. */
export interface PanelsInScene {
  readonly drawn: PanelsDrawn;
  readonly marks: Pick<RowMarksFacts, 'units' | 'words' | 'moves' | 'layer'>;
}

export function usePanelsInScene(
  { panels, panelsDrawn: drawn, units }: StudioScreen,
  { panel: words }: StudioCanvasWords,
  /** Where the marks are drawn: over the roof's own lines. */
  layer: RowMarksFacts['layer'],
): PanelsInScene {
  const { rowMoves: moves } = panels;
  const marks = useMemo(() => ({ units, words, moves, layer }), [units, words, moves, layer]);
  return useMemo(() => ({ drawn, marks }), [drawn, marks]);
}
