'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { StudioScreen } from '@heliogrid/data/react';
import type { RoofShadeDrawn, SunBarView, SunDayLine, SunShade } from '@heliogrid/domain';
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
import { ShadeLine, ShadeTip } from './StudioShadeTip';

type Moves = StudioScreen['moves'];
const NO_SHADE: RoofShadeDrawn = { part: [], whole: [], partOnly: [] };
/** The day line in the shade layer's own units: sunrise at 0, sunset at 1, and as high. */
const LINE = 1;

/**
 * Row 1: the four days, always in view, and the date of the day picked — a chip that opens the
 * calendar, for a date of the person's own (board frame 6); at its end, two small buttons for a
 * roof's shade: the sun path, and its shade times, shown only on demand. It stays as it is through
 * a slide and a play: only a new day or a press draws it again.
 */
const Days = memo(function Days({
  chips,
  day,
  date,
  calendar,
  shade,
  chart,
  info,
  doubt,
  onInfo,
  words,
  moves,
}: Pick<SunBarView, 'chips' | 'day' | 'date'> & {
  calendar: boolean;
  /** A roof's shade can be read this day: the two shade buttons stand at the row's end. */
  shade: boolean;
  chart: boolean;
  info: boolean;
  /**
   * Why the shade is in doubt (D3), or `null`: the info button carries a warning mark until its
   * times are seen, and speaks the reason after its name.
   */
  doubt: TranslatedText | null;
  onInfo: (open: boolean) => void;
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
      {shade ? (
        <>
          <Pressable
            className="hg-time-chip hg-time-icon hg-time-chart"
            accessibilityRole="button"
            accessibilityLabel={words.sunChartTitle}
            accessibilityState={{ expanded: chart }}
            onPress={() => moves.showSunChart(!chart)}
          >
            <ShellGlyph name="bar-chart" size="sm" tone="current" />
          </Pressable>
          <Pressable
            className="hg-time-chip hg-time-icon hg-time-info"
            accessibilityRole="button"
            accessibilityState={{ expanded: info }}
            onPress={() => onInfo(!info)}
          >
            <ShellGlyph name="info" size="sm" tone="current" />
            <span className="hg-spoken-only">{words.sunShadeTimes}</span>
            {doubt === null ? null : (
              <>
                {info ? null : (
                  <span className="hg-time-doubt">
                    <ShellGlyph name="alert-triangle" size="xs" tone="current" />
                  </span>
                )}
                <span className="hg-spoken-only">{doubt}</span>
              </>
            )}
          </Pressable>
        </>
      ) : null}
    </div>
  );
});

const dateChip = () => document.querySelector<HTMLElement>('button.hg-time-date');
const infoButton = () => document.querySelector<HTMLElement>('button.hg-time-info');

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
  info,
  onInfo,
  footRef,
}: {
  studio: StudioScreen;
  words: StudioCanvasWords;
  /** An upright phone: the strip has the foot alone, with its own ×. */
  alone: boolean;
  /** The shade times are shown, from the info button. */
  info: boolean;
  onInfo: (open: boolean) => void;
  /** The strip holds the foot: the camera frames above it. */
  footRef: Ref<HTMLElement> | null;
}) {
  const { view, playing, chart, calendar, date } = studio.sunBar;
  const { moves, sunShade } = studio;
  const format = useFormat();
  const roof = studio.topMarks[studio.sunChartRoof]?.name;
  const shade =
    view !== null && view.line !== null && sunShade.kind !== 'none' && roof !== undefined;
  // The shade card went while its retry held the focus: the focus goes to the info button.
  useFocusBack(shade && (info || sunShade.kind === 'failed'), infoButton);
  if (view === null) return null;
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
        shade={shade}
        chart={chart}
        info={info}
        doubt={doubt}
        onInfo={onInfo}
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
      {/* On demand; a read that failed shows anyway, with its retry. */}
      {!shade || !(info || sunShade.kind === 'failed') ? null : (
        <ShadeTip open={info} onAway={() => onInfo(false)}>
          <ShadeLine
            shade={sunShade}
            doubt={doubt}
            // The 3D view draws no neighbour or tree; LiDAR does, and the top view shows no sun.
            nearby={studio.view !== 'top' && !studio.lidar.view.on && studio.site.layers.length > 0}
            roof={words.sheetRoof(roof)}
            words={words}
            onRetry={studio.site.retry}
          />
        </ShadeTip>
      )}
    </section>
  );
}
