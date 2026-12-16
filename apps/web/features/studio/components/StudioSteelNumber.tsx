'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelLengthTyping } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { IconButton, Input, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import { type FocusEvent, type KeyboardEvent, useState } from 'react';
import { boxOnDigit } from './slider-digit';

/**
 * One length of the steel (`T-M05-005`, §13, `M24`): the slider first, with − and +; the small keyboard
 * to type it, in metres or in feet and inches (`6 9`, `6'9`, `6.75`; a comma is a point; ′ and ″ beside
 * the box when feet are on); and the arrow back to automatic where a person set it. Each release, each
 * Enter, is one Undo step. On a phone with the keyboard up, the sheet shrinks to this one box. The
 * slider or the box is this number's own pick: it opens on its slider each time its sheet opens.
 */

/** A length of the steel as the sheet holds it, all in metres. */
export interface SteelLength {
  readonly metres: number;
  /** A person set it: the arrow back to automatic shows. */
  readonly hand: boolean;
  /** What may be typed, and the slider's own ends. */
  readonly min: number;
  readonly max: number;
  readonly slideMin: number;
  readonly slideMax: number;
}

/** A length this near the one standing is the same: nothing is saved. */
const SAME_M = 1e-4;
const SIGNS = ['′', '″'] as const;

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
  length: SteelLength;
  units: MeasurementSystem;
  typing: SteelLengthTyping;
  words: Pick<StudioCanvasWords, 'slideIt' | 'typeIt'> & {
    readonly marks: StudioCanvasWords['steel']['marks'];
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
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  // Each turn to typing, and each ′ or ″, gives the box the focus again.
  const [focus, setFocus] = useState(0);
  const [boxed, setBoxed] = useState(false);
  const { marks } = words;
  const range = [text(length.min), text(length.max)] as const;
  const set = (metres: number) => {
    if (Math.abs(metres - length.metres) > SAME_M) onSet(metres);
  };

  /** The box's length, set where it reads as one inside the range; `false` where it does not. */
  const keep = (): boolean => {
    if (draft === null) return true;
    const metres = typing.read(draft);
    if (metres === null || metres < length.min || metres > length.max) {
      setWrong(true);
      return false;
    }
    setWrong(false);
    setDraft(null);
    set(metres);
    return true;
  };
  const onKey = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    boxOnDigit(boxed, (digit) => {
      setDraft(digit);
      setFocus((times) => times + 1);
      setBoxed(true);
    })(event);
    if (!boxed) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      keep();
    }
    // Esc takes the typing back; a second one closes the sheet.
    if (event.key === 'Escape' && draft !== null) {
      event.preventDefault();
      setDraft(null);
      setWrong(false);
    }
  };
  // A press on ′ or ″ keeps the length half typed; leaving the box altogether sets it.
  const onLeave = (event: FocusEvent<HTMLFieldSetElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) keep();
  };

  return (
    <div className="hg-sheet-row hg-steel-number" data-open="true" data-typing={boxed}>
      <div className="hg-sheet-row-head">
        <span className="hg-sheet-row-label">{name}</span>
        <span className="hg-sheet-row-value">
          <span className="hg-sheet-number-value">{text(held ?? length.metres)}</span>
          {length.hand ? (
            <IconButton label={marks.auto} variant="ghost" onClick={onAuto}>
              <ShellGlyph name="retry" size="md" />
            </IconButton>
          ) : null}
          <IconButton
            label={boxed ? words.slideIt(name) : words.typeIt(name)}
            variant="ghost"
            pressed={boxed}
            onClick={() => {
              setFocus((times) => times + 1);
              setBoxed((on) => !on);
            }}
          >
            <ShellGlyph name="keyboard" size="md" />
          </IconButton>
        </span>
      </div>
      <fieldset className="hg-sheet-number" aria-label={name} onKeyDown={onKey} onBlur={onLeave}>
        {boxed ? (
          <span className="hg-steel-number-typed">
            <Input
              label={name}
              labelSpokenOnly
              type="decimal"
              density="functional"
              value={draft ?? typing.text(length.metres)}
              onChange={setDraft}
              focusRequest={focus}
              {...(wrong && { error: marks.notLength(...range) })}
              {...(typing.feet
                ? {}
                : { trailing: <span className="hg-steel-number-unit">m</span> })}
            />
            {typing.feet
              ? SIGNS.map((sign, at) => (
                  <IconButton
                    key={sign}
                    label={at === 0 ? marks.feet : marks.inches}
                    variant="ghost"
                    onClick={() => {
                      setDraft(`${draft ?? typing.text(length.metres)}${sign}`);
                      setFocus((times) => times + 1);
                    }}
                  >
                    <span className="hg-steel-number-sign" aria-hidden="true">
                      {sign}
                    </span>
                  </IconButton>
                ))
              : null}
          </span>
        ) : (
          <Slider
            value={held ?? length.metres}
            min={length.slideMin}
            max={length.slideMax}
            step={typing.step}
            label={name}
            labelSpokenOnly
            format={text}
            words={sliderWords(t)}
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
        {wrong ? null : (
          <span className="hg-steel-number-range">{marks.range(...range, false)}</span>
        )}
        <span className="hg-steel-number-range-short">{marks.range(...range, true)}</span>
      </fieldset>
    </div>
  );
}
