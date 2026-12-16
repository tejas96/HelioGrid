'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelLengthTyping, SteelLengthView } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { IconButton, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import { useState } from 'react';
import { LengthBox, type Marks, sameLength, useLengthDraft } from './StudioSteelLengthBox';
import { boxOnDigit } from './slider-digit';

/**
 * One length of the steel (`T-M05-005`, `M24`): the slider first, with − and +; the small keyboard
 * to type it, in metres or in feet and inches (`6 9`, `6'9`, `6.75`; a comma is a point; ′ and ″ beside
 * the box when feet are on); and the arrow back to automatic where a person set it. Each release, each
 * Enter, each *Done*, is one Undo step. The slider runs the usual stretch; the box takes all a reader
 * takes, and the range said while typing is the box's. On a phone with the keyboard up, the sheet shrinks to this one row, with *Done* beside the box. The
 * slider or the box is this number's own pick: it opens on its slider each time its sheet opens.
 */
export function StudioSteelNumber({
  name,
  length,
  units,
  typing,
  words,
  now,
  onSet,
  onAuto,
}: {
  name: TranslatedText;
  length: SteelLengthView;
  units: MeasurementSystem;
  typing: SteelLengthTyping;
  words: Pick<StudioCanvasWords, 'slideIt' | 'typeIt'> & {
    readonly marks: Marks;
  };
  /** Where the steel stands now, marked on the track with its word (`M18`). */
  now?: { readonly metres: number; readonly label: TranslatedText };
  onSet: (metres: number) => void;
  onAuto: () => void;
}) {
  const t = useTranslate();
  const format = useFormat();
  const text = (metres: number) => format.steelLength(metres, units);
  const [held, setHeld] = useState<number | null>(null);
  // Each turn to typing, and each ′ or ″, gives the box the focus again.
  const [focus, setFocus] = useState(0);
  const [boxed, setBoxed] = useState(false);
  // Leaving the box by its Esc or *Done*, or the arrow back to automatic, gives the slider the focus:
  // never the map, whose arrows pan.
  const [slid, setSlid] = useState<number | null>(null);
  const { marks } = words;
  const range = [text(length.typed.min), text(length.typed.max)] as const;
  const box = useLengthDraft(length.metres, length.typed, typing, onSet);
  const set = (metres: number) => {
    if (!sameLength(metres, length.metres)) onSet(metres);
  };
  const open = () => {
    setFocus((times) => times + 1);
    setBoxed(true);
  };
  // Back to the slider keeps what was typed, as leaving the box does; a length that reads as none stays.
  const close = () => {
    if (box.keep()) setBoxed(false);
  };
  const onKey = boxOnDigit(boxed, (digit) => {
    box.type(digit);
    open();
  });

  return (
    <div className="hg-sheet-row hg-steel-number" data-open="true" data-typing={boxed}>
      <div className="hg-sheet-row-head">
        <span className="hg-sheet-row-label">{name}</span>
        <span className="hg-sheet-row-value">
          <span className="hg-sheet-number-value">{text(held ?? length.metres)}</span>
          {length.hand ? (
            <IconButton
              label={marks.auto}
              variant="ghost"
              onClick={() => {
                onAuto();
                // The arrow goes with the change it takes back: the slider keeps the focus.
                setSlid((times) => (times ?? 0) + 1);
              }}
            >
              <ShellGlyph name="retry" size="md" />
            </IconButton>
          ) : null}
          <IconButton
            label={boxed ? words.slideIt(name) : words.typeIt(name)}
            variant="ghost"
            pressed={boxed}
            onClick={boxed ? close : open}
          >
            <ShellGlyph name="keyboard" size="md" />
          </IconButton>
        </span>
      </div>
      <fieldset className="hg-sheet-number" aria-label={name} onKeyDown={onKey}>
        {boxed ? (
          <LengthBox
            {...{ name, range, typing, box, marks, focus }}
            metres={length.metres}
            refocus={() => setFocus((times) => times + 1)}
            onClose={() => {
              box.back();
              setBoxed(false);
              setSlid((times) => (times ?? 0) + 1);
            }}
          />
        ) : (
          <Slider
            value={held ?? length.metres}
            min={length.min}
            max={length.max}
            step={typing.step}
            label={name}
            labelSpokenOnly
            format={text}
            words={sliderWords(t)}
            {...(slid === null ? {} : { focusRequest: slid })}
            {...(now === undefined
              ? {}
              : { ticks: [{ value: now.metres, label: now.label }], nudge: 'step' as const })}
            onInput={setHeld}
            onCommit={(metres) => {
              setHeld(null);
              set(metres);
            }}
          />
        )}
        {/* What may be typed, said while typing (`M24`): with Enter and Esc where a keyboard is, short
            on a touch screen. The slider's track shows its own ends, so it needs no words. */}
        {boxed && !box.wrong ? (
          <>
            <span className="hg-steel-number-range">{marks.range(...range, false)}</span>
            <span className="hg-steel-number-range-short">{marks.range(...range, true)}</span>
          </>
        ) : null}
      </fieldset>
    </div>
  );
}
