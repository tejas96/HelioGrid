'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { MeasurementSystem } from '@heliogrid/domain';
import { numberFieldWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  IconButton,
  NumberField,
  ShellGlyph,
  Slider,
  type SliderTick,
  useFormat,
} from '@heliogrid/ui';
import { useState } from 'react';
import { keepFocusInBox, SteelAskLengthBox, TypedDone } from './StudioSteelLengthBox';

type AskLength = {
  readonly units: MeasurementSystem;
  readonly marks: StudioCanvasWords['steel']['marks'];
};

/**
 * The box a question's number is typed in: a length in the design's units, else the figure in its unit,
 * with *Done* beside it while the phone's keyboard is up — a length's box takes its own from `marks`.
 */
function AskTyped({
  name,
  value,
  min,
  max,
  step,
  unit,
  length,
  precision,
  done,
  onSet,
  onClose,
}: {
  name: TranslatedText;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  length?: AskLength;
  precision?: number;
  done: TranslatedText;
  onSet: (value: number) => void;
  onClose: () => void;
}) {
  const t = useTranslate();
  if (length !== undefined) {
    return (
      <SteelAskLengthBox
        {...{ name, min, max, onSet, onClose }}
        metres={value}
        units={length.units}
        marks={length.marks}
      />
    );
  }
  return (
    <fieldset className="hg-steel-number-typed" onMouseDown={keepFocusInBox}>
      <NumberField
        label={name}
        labelSpokenOnly
        value={value}
        min={min}
        max={max}
        step={step}
        unit={unit}
        density="functional"
        words={numberFieldWords(t)}
        focusRequest={1}
        {...(precision === undefined ? {} : { precision })}
        onCommit={onSet}
      />
      <TypedDone
        label={done}
        onDone={() => {
          // Leaving the box sets what was typed, as the field does on its own blur; then the slider.
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          onClose();
        }}
      />
    </fieldset>
  );
}

/**
 * One number a question of the steel asks (`T-M05-005`: slider first): the slider with − and +,
 * and the small keyboard beside its value to type it instead. Each release, each Enter, is one Undo
 * step. A number in mm or m², as its name says; a length in the design's units, shown and typed alike;
 * the start a question stands on is ticked on the track.
 */
export function StudioSteelAskNumber({
  name,
  value,
  min,
  max,
  step,
  unit,
  length,
  digits,
  precision,
  mark,
  ticks,
  disabled = false,
  shownAs,
  typeIt,
  slideIt,
  done,
  onLive,
  onSet,
}: {
  name: TranslatedText;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Shown after the figure, never translated: m, mm. */
  unit: string;
  /**
   * A length in metres, shown and typed as the design shows lengths: metres, or feet and inches (the
   * box's words in `marks`).
   */
  length?: AskLength;
  /** Places after the point the figure shows. */
  digits: number;
  /** Places after the point the box keeps: 0 for a count. */
  precision?: number;
  /** The start the steel stands on until a person sets it. */
  mark?: number;
  ticks?: readonly SliderTick[];
  disabled?: boolean;
  /** The figure in words of its own ("1 in 100"); else the figure and its unit. */
  shownAs?: (value: number) => string;
  typeIt: TranslatedText;
  slideIt: TranslatedText;
  /**
   * *Done* beside a figure's box while the phone's keyboard is up; a length's box takes its own from
   * `marks`.
   */
  done: TranslatedText;
  /** The value as the slider moves, before it is let go; `null` once it is (the 3D follows it). */
  onLive?: (value: number | null) => void;
  onSet: (value: number) => void;
}) {
  const t = useTranslate();
  const format = useFormat();
  const [typing, setTyping] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const shown = held ?? value;
  const system = length?.units;
  const text =
    shownAs ??
    (system === undefined
      ? (each: number) => `${each.toFixed(digits)} ${unit}`
      : (metres: number) => format.steelLength(metres, system));
  return (
    <fieldset
      className="hg-steel-ask-number"
      aria-label={name}
      disabled={disabled}
      data-typing={typing}
    >
      <span className="hg-steel-ask-head">
        <span>{name}</span>
        <b>{text(shown)}</b>
        <IconButton
          label={typing ? slideIt : typeIt}
          variant="ghost"
          pressed={typing}
          onClick={() => setTyping((now) => !now)}
        >
          <ShellGlyph name="keyboard" size="md" />
        </IconButton>
      </span>
      {typing ? (
        <AskTyped
          {...{ name, value, min, max, step, unit, done, onSet }}
          onClose={() => setTyping(false)}
          {...(length === undefined ? {} : { length })}
          {...(precision === undefined ? {} : { precision })}
        />
      ) : (
        <Slider
          value={shown}
          min={min}
          max={max}
          step={step}
          label={name}
          labelSpokenOnly
          format={text}
          words={sliderWords(t)}
          disabled={disabled}
          {...(mark === undefined ? {} : { mark })}
          {...(ticks === undefined ? {} : { ticks })}
          onInput={(each) => {
            setHeld(each);
            onLive?.(each);
          }}
          onCommit={(each) => {
            setHeld(null);
            onLive?.(null);
            onSet(each);
          }}
        />
      )}
    </fieldset>
  );
}
