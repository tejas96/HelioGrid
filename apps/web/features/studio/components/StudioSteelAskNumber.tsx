'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { MeasurementSystem } from '@heliogrid/domain';
import { numberFieldWords, sliderWords } from '@heliogrid/i18n';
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

/**
 * One number a question of the steel asks (`T-M05-005`, §13: slider first): the slider with − and +,
 * and the small keyboard beside its value to type it instead. Each release, each Enter, is one Undo
 * step. A number in mm or m², as its name says; the start a question stands on is ticked on the track.
 */
export function StudioSteelAskNumber({
  name,
  value,
  min,
  max,
  step,
  unit,
  units,
  digits,
  mark,
  ticks,
  disabled = false,
  shownAs,
  typeIt,
  slideIt,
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
  /** A length in metres shown as the design shows lengths: metres, or feet and inches. */
  units?: MeasurementSystem;
  /** Places after the point the figure shows. */
  digits: number;
  /** The start the steel stands on until a person sets it. */
  mark?: number;
  ticks?: readonly SliderTick[];
  disabled?: boolean;
  /** The figure in words of its own ("1 in 100"); else the figure and its unit. */
  shownAs?: (value: number) => string;
  typeIt: TranslatedText;
  slideIt: TranslatedText;
  /** The value as the slider moves, before it is let go; `null` once it is (the 3D follows it). */
  onLive?: (value: number | null) => void;
  onSet: (value: number) => void;
}) {
  const t = useTranslate();
  const format = useFormat();
  const [typing, setTyping] = useState(false);
  const [held, setHeld] = useState<number | null>(null);
  const shown = held ?? value;
  const system = unit === 'm' ? units : undefined;
  const text =
    shownAs ??
    (system === undefined
      ? (each: number) => `${each.toFixed(digits)} ${unit}`
      : (metres: number) => format.steelLength(metres, system));
  return (
    <fieldset className="hg-steel-ask-number" aria-label={name} disabled={disabled}>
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
          onCommit={onSet}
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
