'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { StudioScreen } from '@heliogrid/data/react';
import type {
  RoofShadeDrawn,
  SunBarView,
  SunDayLine,
  SunShade,
  SunShadeShown,
} from '@heliogrid/domain';
import { calendarWords, type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import {
  Calendar,
  IconButton,
  Pressable,
  ShellGlyph,
  Slider,
  useFormat,
  useReducedMotion,
} from '@heliogrid/ui';
import { memo, type Ref, useRef } from 'react';
import { useFocusBack } from '../hooks/use-focus-back';
import { usePressAway } from '../hooks/use-press-away';

type Moves = StudioScreen['moves'];
const NO_SHADE: RoofShadeDrawn = { part: [], whole: [], partOnly: [] };
/** The row while its times are on their way: it stays in its place, and a press does nothing. */
const NOTHING = () => {};
/** The day line in the shade layer's own units: sunrise at 0, sunset at 1, and as high. */
const LINE = 1;

/**
 * Row 1: the four days, always in view, and the date of the day picked — a chip that opens the
 * calendar, for a date of the person's own (board frame 6). It stays as it is through a slide and
 * a play: only a new day draws it again.
 */
const Days = memo(function Days({
  chips,
  day,
  date,
  calendar,
  words,
  moves,
}: Pick<SunBarView, 'chips' | 'day' | 'date'> & {
  calendar: boolean;
  words: StudioCanvasWords;
  moves: Moves;
}) {
  const format = useFormat();
  const months = format.monthNames('short');
  const dateOf = (on: SunBarView['date']) => words.sunDate(on.day, months[on.month - 1] ?? '');
  return (
    <div className="hg-time-days">
      <span className="hg-time-chips" role="radiogroup" aria-label={words.sunDays}>
        {chips.map((chip) => (
          <Pressable
            key={chip.key}
            className="hg-time-chip"
            accessibilityRole="radio"
            accessibilityState={{ checked: chip.key === day }}
            onPress={() => moves.pickSunDay(chip.key)}
          >
            {words.sunDay(chip.key, dateOf(chip.on))}
          </Pressable>
        ))}
      </span>
      <Pressable
        className="hg-time-chip hg-time-date"
        accessibilityRole="button"
        accessibilityLabel={words.sunPickDate(dateOf(date))}
        accessibilityState={{ selected: day === 'date', expanded: calendar }}
        onPress={() => moves.showSunCalendar(!calendar)}
      >
        <ShellGlyph name="calendar" size="sm" tone="current" />
        {dateOf(date)}
      </Pressable>
    </div>
  );
});

const dateChip = () => document.querySelector<HTMLElement>('button.hg-time-date');

/**
 * The app's own calendar over the strip (board frame 6): a tap on a date picks it and closes the
 * calendar; a press outside it, Esc and the phone's back put it away. A press on the scene only
 * puts it away: no roof opens, no day's path is picked and the view stays; a press on another
 * control also does that control's work. The focus then goes back to the date chip that opened it.
 */
function DateCalendar({ open, date, moves }: { open: boolean; date: string; moves: Moves }) {
  const t = useTranslate();
  const box = useRef<HTMLDivElement>(null);
  usePressAway(box, open, () => moves.showSunCalendar(false), '.hg-time-date', '.hg-studio-scene');
  useFocusBack(open, dateChip);
  if (!open) return null;
  return (
    <div ref={box} className="hg-studio-glass hg-time-calendar">
      <Calendar
        words={calendarWords(t)}
        value={date}
        density="functional"
        onChange={(value) => {
          if (typeof value === 'string') moves.pickSunDate(value);
        }}
      />
    </div>
  );
}

/**
 * The roof's shade on the day line: dim where all of the roof is in shade, half as dim where only
 * part of it is, the line's own bright where it has sun. A stretch that runs to sunrise or sunset
 * dims the line's rounded end too.
 */
const ShadeOnLine = memo(function ShadeOnLine({ part, whole, partOnly }: RoofShadeDrawn) {
  if (part.length === 0) return null;
  /** Which shade reaches an end of the line, the deeper first. */
  const reaches = (at: (shade: readonly SunShade[]) => boolean) => {
    if (at(whole)) return 'whole';
    return at(part) ? 'part' : undefined;
  };
  const rect = (stretch: SunShade, tone: 'part' | 'whole') => (
    <rect
      key={`${tone}:${stretch.fromShare}`}
      className={tone === 'part' ? 'hg-time-shade-part' : undefined}
      x={stretch.fromShare * LINE}
      width={(stretch.toShare - stretch.fromShare) * LINE}
      height={LINE}
    />
  );
  return (
    <span
      className="hg-time-shades"
      data-from-rise={reaches((shade) => shade[0]?.fromShare === 0)}
      data-to-set={reaches((shade) => shade[shade.length - 1]?.toShare === 1)}
    >
      <svg viewBox={`0 0 ${LINE} ${LINE}`} preserveAspectRatio="none" aria-hidden="true">
        {partOnly.map((stretch) => rect(stretch, 'part'))}
        {whole.map((stretch) => rect(stretch, 'whole'))}
      </svg>
    </span>
  );
});

/**
 * Row 2: Play, the day as one line from sunrise to sunset with the sun as its handle, and the time
 * in a fixed place. Where there is room the line's two ends read sunrise and sunset; on a phone
 * they are spoken, and the handle reads them at its two ends.
 */
function DayLine({
  line,
  shade,
  wide,
  playing,
  words,
  moves,
}: {
  line: SunDayLine;
  /** When the roof is in shade that day; none while it is not known: the line is all bright. */
  shade: RoofShadeDrawn;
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
          <ShadeOnLine part={shade.part} whole={shade.whole} partOnly={shade.partOnly} />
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
      {/* Drawn for the eye alone: the handle speaks the time, and a live region here would read it
          on every frame of a play. */}
      <span className="hg-time-now" aria-hidden="true">
        {now}
      </span>
    </>
  );
}

/**
 * Row 3, the shade line (board frames 3, 8 and 9): whose shade it is and when, on the day picked,
 * and a tap opens the sun chart. While the site data is on its way it says so, never an empty row;
 * where the data did not come, a tap asks again.
 */
const ShadeLine = memo(function ShadeLine({
  shade,
  doubt,
  nearby,
  roof,
  chart,
  words,
  onChart,
  onRetry,
}: {
  shade: Exclude<SunShadeShown, { kind: 'none' }>;
  /** The height map stands far from the roof: what the sheet says of it, spoken here; else `null`. */
  doubt: TranslatedText | null;
  /** The times count neighbours and trees this view does not draw: the line says so; else `false`. */
  nearby: boolean;
  /** The roof the shade is read for, as its sheet names it. */
  roof: TranslatedText;
  chart: boolean;
  words: StudioCanvasWords;
  onChart: (open: boolean) => void;
  onRetry: () => void;
}) {
  const format = useFormat();
  // One button through every state, so the keyboard's focus stays on the row when a retry turns it
  // to loading and then to the shade times.
  if (shade.kind !== 'known') {
    const failed = shade.kind === 'failed';
    return (
      <Pressable
        className="hg-time-shade-line"
        accessibilityRole="button"
        accessibilityState={failed ? {} : { busy: true, disabled: true }}
        onPress={failed ? onRetry : NOTHING}
      >
        <span className="hg-time-shade-words">
          {words.sunChartWait(shade.kind)}
          {failed ? <span className="hg-spoken-only">{words.tryAgain}</span> : null}
        </span>
        {failed ? <ShellGlyph name="retry" size="sm" tone="current" /> : null}
      </Pressable>
    );
  }
  const timesOf = (stretches: readonly SunShade[]) =>
    stretches.map((stretch) => `${format.time(stretch.from.hhmm)}–${format.time(stretch.to.hhmm)}`);
  return (
    <Pressable
      className="hg-time-shade-line"
      accessibilityRole="button"
      accessibilityState={{ expanded: chart }}
      onPress={() => onChart(!chart)}
    >
      {/* The height map stands far from this roof (D3): the shade is in doubt, and the chart says why. */}
      {doubt === null ? null : <ShellGlyph name="alert-triangle" size="sm" tone="current" />}
      <span className="hg-time-shade-words">
        {words.sunShadeOf(roof, timesOf(shade.part), timesOf(shade.whole))}
        {doubt === null ? null : <span className="hg-spoken-only">{doubt}</span>}
        {nearby && shade.part.length > 0 ? (
          <span className="hg-time-shade-near">{words.sunShadeNearby}</span>
        ) : null}
      </span>
      <ShellGlyph name="bar-chart" size="sm" tone="current" />
    </Pressable>
  );
});

/**
 * The one time strip (board frames 1 to 15), the same in the 3D view and in LiDAR: three thin rows
 * with no card behind them, so the scene shows between its parts. Row 1 the days and the date,
 * which opens the calendar; row
 * 2 Play, the day line — bright where the roof has sun, dim where it is in shade — and the time;
 * row 3 the roof's shade times, which open the sun chart. On an upright phone it has the foot alone
 * and carries its own ×; where the tools stand beside it, the Sun tool closes it. The sky is the
 * same in light and dark, so the strip is too.
 */
export function StudioTimeStrip({
  studio,
  words,
  alone,
  footRef,
}: {
  studio: StudioScreen;
  words: StudioCanvasWords;
  /** An upright phone: the strip has the foot alone, with its own ×. */
  alone: boolean;
  /** The strip holds the foot: the camera frames above it. */
  footRef: Ref<HTMLElement> | null;
}) {
  const { view, playing, chart, calendar, date } = studio.sunBar;
  const { moves, sunShade } = studio;
  const format = useFormat();
  if (view === null) return null;
  const roof = studio.topMarks[studio.sunChartRoof]?.name;
  const far = studio.sunShadeFar;
  const height = (metres: number) => format.roofHeight(metres, studio.units);
  const doubt =
    far === null ? null : words.siteFit(far.line, height(far.mapM), height(Math.abs(far.byM)));
  return (
    <section ref={footRef} className="hg-time-strip" data-alone={alone} aria-label={words.sun}>
      <Days
        chips={view.chips}
        day={view.day}
        date={view.date}
        calendar={calendar}
        words={words}
        moves={moves}
      />
      {date === null ? null : <DateCalendar open={calendar} date={date} moves={moves} />}
      {view.line === null ? (
        <p className="hg-time-down">
          <ShellGlyph name="moon" size="sm" tone="current" />
          {words.sunDown}
        </p>
      ) : (
        <DayLine
          line={view.line}
          shade={sunShade.kind === 'known' ? sunShade : NO_SHADE}
          wide={!alone}
          playing={playing}
          words={words}
          moves={moves}
        />
      )}
      {alone ? (
        <span className="hg-time-close">
          <IconButton label={words.sunClose} variant="ghost" onClick={moves.closeSun}>
            <ShellGlyph name="close" size="sm" tone="current" />
          </IconButton>
        </span>
      ) : null}
      {view.line === null || sunShade.kind === 'none' || roof === undefined ? null : (
        <ShadeLine
          shade={sunShade}
          doubt={doubt}
          // The 3D view draws no neighbour or tree; LiDAR does, and the top view shows no sun.
          nearby={studio.view !== 'top' && !studio.lidar.view.on && studio.site.layers.length > 0}
          roof={words.sheetRoof(roof)}
          chart={chart}
          words={words}
          onChart={moves.showSunChart}
          onRetry={studio.site.retry}
        />
      )}
    </section>
  );
}
