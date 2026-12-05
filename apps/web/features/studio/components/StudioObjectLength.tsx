'use client';
import {
  enterSetsLength,
  objectGapSlide,
  objectGapTyped,
  type SteadyStudio,
} from '@heliogrid/data/react';
import { numberFieldWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Button,
  IconButton,
  NumberField,
  ShellGlyph,
  Slider,
  useDesktopShell,
  useFormat,
} from '@heliogrid/ui';
import { type KeyboardEvent, useState } from 'react';
import { keyFieldOf } from '../hooks/key-field';
import { digitOnSlider } from './slider-digit';

/**
 * The box that types a thing's gap to a side (`T-M05-003`, frames 7 and 10), opened by a tap on its
 * length: the studio's length box — its head with the value, the small switch to a box to type and
 * ×, the slider first with − and +, then Set. Set or Enter moves the thing until its gap is that
 * length, one Undo step; × or Esc keeps the old gap.
 */
export function StudioObjectLength({
  studio,
  words,
}: {
  studio: SteadyStudio;
  words: StudioCanvasWords;
}) {
  const { objects, units } = studio;
  const open = objects.state.panel === 'length' ? objects.state.length : null;
  if (open === null) return null;
  return (
    <GapBox key={open.side} metres={open.metres} studio={studio} units={units} words={words} />
  );
}

function GapBox({
  metres,
  studio,
  units,
  words,
}: {
  metres: number;
  studio: SteadyStudio;
  units: SteadyStudio['units'];
  words: StudioCanvasWords;
}) {
  const t = useTranslate();
  const format = useFormat();
  const desktop = useDesktopShell() === true;
  // The gap held here until it is set: nothing else shows it.
  const [gap, setGap] = useState(metres);
  const { moves } = studio.objects;
  const slide = objectGapSlide(metres);
  const typing = studio.numberEntry === 'box' || gap > slide.max;
  const typed = objectGapTyped(gap, units);
  const text = (value: number) => format.roofLength(value, units, false);
  const onKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    // Enter on × or the switch is that button's own.
    if (event.key === 'Enter' && enterSetsLength(keyFieldOf(event.target))) {
      event.preventDefault();
      moves.setLength(gap);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      moves.closePanel();
      return;
    }
    // A digit typed on the slider: the person wants to type. The box opens.
    if (!typing && digitOnSlider(event) !== null) studio.moves.chooseNumberEntry('box');
  };
  return (
    <form
      className="hg-studio-glass hg-length-box"
      aria-label={words.objectGapTitle}
      onSubmit={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
    >
      <div className="hg-length-box-head">
        <span className="hg-length-box-title">
          <span className="hg-length-box-label">{words.objectGapTitle}</span>
          <span className="hg-length-box-value">{text(gap)}</span>
        </span>
        <IconButton
          label={typing ? words.slideLength : words.typeLength}
          variant="ghost"
          pressed={typing}
          disabled={gap > slide.max}
          onClick={() => studio.moves.chooseNumberEntry(typing ? 'slider' : 'box')}
        >
          <ShellGlyph name="keyboard" size="md" />
        </IconButton>
        <IconButton label={words.objectGapClose} variant="ghost" onClick={moves.closePanel}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </div>
      {typing ? (
        <NumberField
          label={words.objectGapTitle}
          labelSpokenOnly
          value={typed.value}
          min={typed.min}
          max={typed.max}
          step={typed.step}
          unit={typed.unit}
          density="functional"
          words={numberFieldWords(t)}
          focusRequest={1}
          commits="as-typed"
          onCommit={(value) => setGap(typed.back(value))}
        />
      ) : (
        <Slider
          value={gap}
          min={slide.min}
          max={slide.max}
          step={slide.step}
          mark={metres}
          label={words.objectGapTitle}
          labelSpokenOnly
          focusRequest={desktop ? 1 : undefined}
          format={text}
          words={sliderWords(t)}
          onInput={setGap}
        />
      )}
      <div className="hg-length-box-row hg-studio-object-gap-row">
        <Button
          variant="primary"
          size="md"
          onClick={() => moves.setLength(gap)}
          icon={<ShellGlyph name="check" size="sm" />}
        >
          {words.setLength}
        </Button>
      </div>
    </form>
  );
}
