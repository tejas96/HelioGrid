'use client';
import { type StudioScreen, steelLengthTypingOf } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, ShellGlyph } from '@heliogrid/ui';
import type { Ref } from 'react';
import { StudioSteelNumber } from './StudioSteelNumber';

type NumberStudio = Pick<
  StudioScreen,
  'steel' | 'units' | 'numberEntry' | 'moves' | 'canUndo' | 'editing'
>;

/**
 * A row's own number, opened by a tap on its mark (`T-M05-005`, §9, `M24`): its legs apart at most, or
 * how far its bars pass the last leg. A sheet that changes the steel has no ×: each change stands at
 * once, *Undo* takes it back, *Done* closes. With the phone's keyboard up it shrinks to the box alone.
 */
export function StudioSteelRowNumber({
  studio,
  words,
  footRef,
}: {
  studio: NumberStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const { number, moves } = studio.steel;
  if (number === null) return null;
  const { marks } = words.steel;
  const name = marks.number(number.number);
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-steel-number-sheet"
      data-part="steel-number"
      aria-label={name}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{marks.panels(number.panels)}</span>
          </span>
        </div>
        <StudioSteelNumber
          name={name}
          length={number}
          units={studio.units}
          typing={steelLengthTypingOf(studio.units)}
          entry={{ entry: studio.numberEntry, choose: studio.moves.chooseNumberEntry }}
          words={{ slideIt: words.slideIt, typeIt: words.typeIt, marks }}
          onSet={moves.setNumber}
          onAuto={() => moves.setNumber(null)}
        />
        <div className="hg-panels-foot">
          <Button
            variant="ghost"
            size="md"
            disabled={!studio.canUndo}
            onClick={studio.moves.undo}
            icon={<ShellGlyph name="undo" size="md" tone="current" />}
          >
            {words.undo}
          </Button>
          <span className="hg-panels-acts">
            <Button variant="primary" size="md" onClick={moves.close}>
              {words.steel.done}
            </Button>
          </span>
        </div>
      </div>
    </section>
  );
}
