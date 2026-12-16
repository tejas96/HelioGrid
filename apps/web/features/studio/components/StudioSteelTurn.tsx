'use client';
import type { SteelCardView, SteelMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, useFormat } from '@heliogrid/ui';

/** The turned count is in: only then does the yes turn the panels. */
export const turnReady = (card: SteelCardView): boolean => {
  const turned = card.turn?.turned ?? null;
  return turned !== null && typeof turned === 'object';
};

/**
 * Rail-less on upright panels (`T-M05-005`, `R19`): the panels now and, once the Panels step's own layout
 * has worked it out, the same rows turned — "now 56 panels, 32.8 kWp; turned 52, 30.4 kWp" — before the
 * one yes turns them. A layout that could not be worked out says so, with *Try again*.
 */
export function StudioSteelTurn({
  card,
  moves,
  words,
}: {
  card: SteelCardView;
  moves: Pick<SteelMoves, 'turnAgain'>;
  words: StudioCanvasWords['steel'];
}) {
  const format = useFormat();
  const { turn } = card;
  if (turn === null) return null;
  const kwp = (value: number | null) =>
    value === null ? '' : format.withUnit(value.toFixed(1), 'kWp');
  const { turned } = turn;
  const said =
    turned === null || turned === 'coming'
      ? null
      : turned === 'failed'
        ? false
        : { count: turned.panels, kwp: kwp(turned.kwp) };
  return (
    <p className="hg-steel-turn" aria-busy={said === null}>
      {words.rails.turn(words.roofs.linePanels(turn.panels), kwp(turn.kwp), said)}
      {said === false ? (
        <Button variant="ghost" size="sm" onClick={moves.turnAgain}>
          {words.retry}
        </Button>
      ) : null}
    </p>
  );
}
