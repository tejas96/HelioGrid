'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { type SteelBarActs, steelLengthTypingOf } from '@heliogrid/data/react';
import { PANEL_ROD_MAX_M } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, type ShellGlyphName, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { StudioSteelNumber } from './StudioSteelNumber';
import { type SheetStudio, StudioSteelSheetFrame } from './StudioSteelSheetFrame';

/** A press on an arrow moves the rod this far. */
const NUDGE_M = 0.05;
/** The rod's slider: its usual stretch, in metres. */
const SLIDE = { min: 1, max: 5 } as const;

/**
 * A lightning rod (`T-M05-005`, `E24`, §14 rows 69, 70): the Panels step's own rod, on its own foot beside
 * the row, never on the frame, with its own pit: its height, its place — moved a few centimetres at a
 * time — and *Delete*. The row's two earth points stand on the steel.
 */
export function StudioSteelSheetRod({
  rod,
  studio,
  words,
  footRef,
}: {
  rod: Extract<SteelBarActs, { kind: 'rod' }>;
  studio: SheetStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const own = words.steel.rows.act;
  const { moves } = studio.steel.hand;
  const editable = studio.editing.kind === 'editor';
  const far = rod.fromRowM === null ? null : format.steelLength(rod.fromRowM, studio.units);
  const nudges: readonly [ShellGlyphName, TranslatedText, number, number][] = [
    ['chevron-up', own.north, 0, NUDGE_M],
    ['arrow-down', own.south, 0, -NUDGE_M],
    ['chevron-left', own.west, -NUDGE_M, 0],
    ['chevron-right', own.east, NUDGE_M, 0],
  ];
  return (
    <StudioSteelSheetFrame
      name="rod"
      title={own.rod}
      sub={own.rodSaid(far)}
      scope={null}
      extra={
        editable ? (
          <Button variant="ghost" size="md" onClick={moves.rodDrop}>
            {words.steel.hand.act.out}
          </Button>
        ) : null
      }
      {...{ studio, words, footRef }}
    >
      <StudioSteelNumber
        name={own.rodHeight}
        length={{
          metres: rod.heightM,
          hand: false,
          min: 0,
          max: PANEL_ROD_MAX_M,
          slideMin: Math.min(SLIDE.min, rod.heightM),
          slideMax: Math.max(SLIDE.max, rod.heightM),
        }}
        units={studio.units}
        typing={steelLengthTypingOf(studio.units)}
        entry={{ entry: studio.numberEntry, choose: studio.moves.chooseNumberEntry }}
        words={{ slideIt: words.slideIt, typeIt: words.typeIt, marks: words.steel.marks }}
        onSet={moves.rodHeight}
        onAuto={() => undefined}
      />
      {editable ? (
        <div className="hg-steel-hand-row">
          <ShellGlyph name="move" size="md" tone="current" />
          <span className="hg-steel-hand-row-name">{own.move}</span>
          <span className="hg-steel-hand-count">
            {nudges.map(([glyph, label, east, north]) => (
              <IconButton
                key={label}
                label={label}
                variant="ghost"
                onClick={() => moves.rodBy(east, north)}
              >
                <ShellGlyph name={glyph} size="md" />
              </IconButton>
            ))}
          </span>
        </div>
      ) : null}
    </StudioSteelSheetFrame>
  );
}
