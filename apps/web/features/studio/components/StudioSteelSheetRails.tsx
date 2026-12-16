'use client';
import { type SteelRailsView, steelLengthTypingOf } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button } from '@heliogrid/ui';
import { type Ref, useState } from 'react';
import { StudioSteelNumber } from './StudioSteelNumber';
import { type SheetStudio, StudioSteelSheetFrame } from './StudioSteelSheetFrame';

/**
 * A rail's supports (`T-M05-005`, `R14`): apart in the middle of the row and, closer, near the roof's
 * edges, where the wind pulls harder — the frame's rail table, which the maker lays in the worker.
 * *Why?* opens the reason with where the edge strip and the spacings come from; *Same spacing
 * everywhere* puts the edges back to the middle's. Each change is one Undo step.
 */
export function StudioSteelSheetRails({
  rails,
  studio,
  words,
  footRef,
}: {
  rails: SteelRailsView;
  studio: SheetStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const [why, setWhy] = useState(false);
  const own = words.steel.rails.supports;
  const { moves } = studio.steel.hand;
  const editable = studio.editing.kind === 'editor';
  const typing = steelLengthTypingOf(studio.units);
  const number = { ...words, marks: words.steel.marks };
  const sub =
    rails.roof === null ? null : own.where(words.steel.roofs.roofName(rails.roof), rails.row);
  return (
    <StudioSteelSheetFrame
      name="rails"
      title={own.title}
      sub={sub}
      scope={null}
      extra={
        rails.same || !editable ? null : (
          <Button variant="ghost" size="md" onClick={moves.railSame}>
            {own.same}
          </Button>
        )
      }
      {...{ studio, words, footRef }}
    >
      <StudioSteelNumber
        name={own.middle}
        length={rails.middle}
        units={studio.units}
        typing={typing}
        words={number}
        onSet={moves.railMiddle}
        onAuto={() => moves.railMiddle(null)}
      />
      {rails.strip === null ? (
        <p className="hg-steel-hand-line">{own.noStrip}</p>
      ) : (
        <>
          <StudioSteelNumber
            name={own.edges}
            length={rails.edges}
            units={studio.units}
            typing={typing}
            words={number}
            onSet={moves.railEdges}
            onAuto={moves.railSame}
          />
          <p className="hg-steel-hand-line">{own.why}</p>
          {why ? (
            <p className="hg-steel-hand-line" role="note">
              {own.stripFrom(rails.strip.source)} {own.spacingFrom(rails.source)}
            </p>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setWhy(true)}>
              {own.whyOpen}
            </Button>
          )}
        </>
      )}
    </StudioSteelSheetFrame>
  );
}
