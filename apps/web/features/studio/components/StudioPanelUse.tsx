'use client';
import type { PanelPicker, PanelsMoves } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button } from '@heliogrid/ui';

/** What each part of the panel picker reads (`StudioPanelPicker.tsx`). */
export interface PickerFacts {
  readonly picker: PanelPicker;
  readonly moves: PanelsMoves;
  readonly words: StudioCanvasWords['panel'];
  /** A phone-width screen: the short words, and a search that opens in the head's place. */
  readonly phone: boolean;
  readonly units: MeasurementSystem;
}

/** *Use this panel*: it rests until a panel is picked and its size is known, and says why. */
export function PickerUse({ picker, moves, words, phone }: PickerFacts) {
  const { picked } = picker;
  const unsized = picked !== null && !picked.sized;
  return (
    <Button
      variant="primary"
      size="md"
      disabled={picked === null || unsized}
      {...(unsized ? { disabledReason: words.needsSize } : {})}
      onClick={moves.usePanel}
    >
      {words.use(phone)}
    </Button>
  );
}
