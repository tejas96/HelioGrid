'use client';
import type { SteadyStudio, StudioScreen } from '@heliogrid/data/react';
import type { SunBarView, SunDayLine } from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  IconButton,
  Pressable,
  ShellGlyph,
  Slider,
  useFormat,
  useReducedMotion,
} from '@heliogrid/ui';
import type { Ref } from 'react';

type Moves = SteadyStudio['moves'];
type StripStudio = SteadyStudio & Pick<StudioScreen, 'sunBar'>;

/** Row 1: the four days, always in view, and the date of the day picked. */
function Days({
  view,
  words,
  moves,
}: {
  view: SunBarView;
  words: StudioCanvasWords;
  moves: Moves;
}) {
  const format = useFormat();
  const months = format.monthNames('short');
  const dateOf = (on: SunBarView['date']) => words.sunDate(on.day, months[on.month - 1] ?? '');
  return (
    <div className="hg-time-days">
      <span className="hg-time-chips" role="radiogroup" aria-label={words.sunDays}>
        {view.chips.map((chip) => (
          <Pressable
            key={chip.key}
            className="hg-time-chip"
            accessibilityRole="radio"
            accessibilityState={{ checked: chip.key === view.day }}
            onPress={() => moves.pickSunDay(chip.key)}
          >
            {words.sunDay(chip.key, dateOf(chip.on))}
          </Pressable>
        ))}
      </span>
      <span className="hg-time-chip hg-time-date">
        <ShellGlyph name="calendar" size="sm" tone="current" />
        {dateOf(view.date)}
      </span>
    </div>
  );
}

/**
 * Row 2: Play, the day as one line from sunrise to sunset with the sun as its handle, and the time
 * in a fixed place. Where there is room the line's two ends read sunrise and sunset; on a phone
 * they are spoken, and the handle reads them at its two ends.
 */
function DayLine({
  line,
  wide,
  playing,
  words,
  moves,
}: {
  line: SunDayLine;
  wide: boolean;
  playing: boolean;
  words: StudioCanvasWords;
  moves: Moves;
}) {
  const t = useTranslate();
  const format = useFormat();
  const still = useReducedMotion();
  const rise = words.sunrise(format.time(line.rise.hhmm));
  const set = words.sunset(format.time(line.set.hhmm));
  const now = format.time(line.at.hhmm);
  // At its two ends the handle reads sunrise and sunset, which a phone has no room to show.
  const spoken = line.minutes <= 0 ? rise : line.minutes >= line.spanMinutes ? set : now;
  return (
    <>
      <span className="hg-time-play">
        <IconButton
          label={playing ? words.sunPause : words.sunPlay}
          variant="surface"
          onClick={() => (playing ? moves.pauseSun() : moves.playSun(still))}
        >
          <ShellGlyph name={playing ? 'pause' : 'play'} size="sm" />
        </IconButton>
      </span>
      <div className="hg-time-line">
        <span className={wide ? 'hg-time-end' : 'hg-spoken-only'}>
          {wide ? <span aria-hidden="true">{format.time(line.rise.hhmm)}</span> : null}
          <span className="hg-spoken-only">{rise}</span>
        </span>
        <div className="hg-time-rail">
          <Slider
            value={line.minutes}
            min={0}
            max={line.spanMinutes}
            step={1}
            label={words.sunTimeOfDay}
            labelSpokenOnly
            steppers={false}
            format={() => spoken}
            words={sliderWords(t)}
            onInput={moves.slideSun}
          />
        </div>
        <span className={wide ? 'hg-time-end' : 'hg-spoken-only'}>
          {wide ? <span aria-hidden="true">{format.time(line.set.hhmm)}</span> : null}
          <span className="hg-spoken-only">{set}</span>
        </span>
      </div>
      <output className="hg-time-now">{now}</output>
    </>
  );
}

/**
 * The one time strip (board frames 1 to 15), the same in the 3D view and in LiDAR: three thin rows
 * with no card behind them, so the scene shows between its parts. Row 1 the days and the date; row
 * 2 Play, the day line and the time; row 3 the way to the sun chart. On an upright phone it has
 * the foot alone and carries its own ×; where the tools stand beside it, the Sun tool closes it.
 * The sky is the same in light and dark, so the strip is too.
 */
export function StudioTimeStrip({
  studio,
  words,
  alone,
  footRef,
}: {
  studio: StripStudio;
  words: StudioCanvasWords;
  /** An upright phone: the strip has the foot alone, with its own ×. */
  alone: boolean;
  /** The strip holds the foot: the camera frames above it. */
  footRef: Ref<HTMLElement> | null;
}) {
  const { view, playing, chart } = studio.sunBar;
  const { moves } = studio;
  if (view === null) return null;
  return (
    <section ref={footRef} className="hg-time-strip" data-alone={alone} aria-label={words.sun}>
      <Days view={view} words={words} moves={moves} />
      {view.line === null ? (
        <p className="hg-time-down">
          <ShellGlyph name="moon" size="sm" tone="current" />
          {words.sunDown}
        </p>
      ) : (
        <DayLine line={view.line} wide={!alone} playing={playing} words={words} moves={moves} />
      )}
      {alone ? (
        <span className="hg-time-close">
          <IconButton label={words.sunClose} variant="ghost" onClick={moves.closeSun}>
            <ShellGlyph name="close" size="sm" tone="current" />
          </IconButton>
        </span>
      ) : null}
      {view.line === null ? null : (
        <Pressable
          className="hg-time-shade-line"
          accessibilityRole="button"
          accessibilityState={{ expanded: chart }}
          onPress={() => moves.showSunChart(!chart)}
        >
          <span className="hg-time-shade-words">{words.sunChart}</span>
          <ShellGlyph name="bar-chart" size="sm" tone="current" />
        </Pressable>
      )}
    </section>
  );
}
