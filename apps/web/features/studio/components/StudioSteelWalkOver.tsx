'use client';
import type { SteelWalkAsk } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button } from '@heliogrid/ui';
import type { Ref } from 'react';
import { SteelAskCard } from './StudioSteelLost';

/**
 * A panel laid over a walkway asks first (`T-M05-005`, §6 rule 1, §7.6), in the step where it was laid,
 * at its foot, alone: *Move the walkway* off the new glass, or *Keep the panel* and take out the
 * walkway's stretch under it; × puts the panels back. The change shows and is not saved before the
 * answer, and the two are one Undo.
 */
export function StudioSteelWalkOver({
  ask,
  words,
  footRef,
}: {
  ask: SteelWalkAsk;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const said = words.steel.ask.walk;
  return (
    <SteelAskCard
      title={said.title(ask.numbers)}
      part="steel-walk-over"
      lead={{ glyph: 'walkway', line: said.why }}
      lines={ask.stuck === 0 ? [] : [said.stuck(ask.stuck)]}
      {...{ words, footRef }}
      onClose={ask.back}
    >
      <Button variant="ghost" size="md" onClick={() => ask.answer(false)}>
        {said.keep}
      </Button>
      <Button variant="primary" size="md" onClick={() => ask.answer(true)}>
        {said.move}
      </Button>
    </SteelAskCard>
  );
}
