'use client';
import type { PanelsStepEvent } from '@heliogrid/domain';
import { useEffect } from 'react';
import type { CardInput } from './panel-card-input';
import type { CardAsks } from './use-card-asks';
import { type CardNow, cardStartOf } from './use-panel-card';
import type { PanelLayouts } from './use-panel-layouts';

/**
 * The number the need comes to is held once the first layout says it: a slower answer of the energy
 * source never moves the panels of an open card.
 */
export function useCardStart(
  input: CardInput,
  asks: CardAsks,
  layoutOf: PanelLayouts['of'],
  dispatch: (event: PanelsStepEvent) => void,
): void {
  const start =
    asks.open && input.state.card.want === null ? cardStartOf(input, asks, layoutOf) : null;
  const startKey = start === null ? null : JSON.stringify(start);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key is the whole of the start
  useEffect(() => {
    if (start !== null) dispatch({ type: 'want', want: start });
  }, [startKey]);
}

/** The slider stands at its end: every panel that fits is on offer. */
export const cardAtEnd = (card: CardNow | null): boolean =>
  card !== null && card.view.status === 'laid' && card.view.count === card.view.fits;
