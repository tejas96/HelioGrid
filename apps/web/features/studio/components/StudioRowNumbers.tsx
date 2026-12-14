'use client';
import {
  type RowInBar,
  type RowMoves,
  type RowNumbersView,
  rowNumberTyped,
} from '@heliogrid/data/react';
import type { MeasurementSystem, RowNumberShown } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { IconButton, ShellGlyph, Switch, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { type NumberEntryPick, StudioNumberLine } from './StudioNumberLine';
import { useLineWords } from './StudioPanelsSaid';
import { rowsName } from './StudioRowBar';

const MM_PER_M = 1_000;

/** A row's number as it is read: degrees, metres or feet, and the small gap in millimetres or inches. */
function useNumberText(units: MeasurementSystem) {
  const format = useFormat();
  return (key: RowNumberShown['key']) => (value: number) => {
    if (key === 'tilt') return `${format.number(value)}°`;
    if (key !== 'gap') return format.roofLength(value, units, false);
    return units === 'imperial'
      ? format.fineLength(value, units)
      : `${format.number(value * MM_PER_M, { maximumFractionDigits: 0 })} mm`;
  };
}

/** Whether a row shades the next at midwinter: in the market's hours, on the shortest day. */
function ShadeLine({
  numbers: { shade, southern },
  units,
  words,
}: {
  numbers: RowNumbersView;
  units: MeasurementSystem;
  words: StudioCanvasWords['panel'];
}) {
  const format = useFormat();
  if (shade === null) return null;
  const { from, to } = format.pack.panels.winterHours;
  const hour = (at: number) => format.time(`${String(at).padStart(2, '0')}:00`);
  const clear = shade.rows === 0;
  return (
    <span className="hg-row-shade" data-clear={clear} role="status">
      {clear ? null : <ShellGlyph name="alert-triangle" size="sm" tone="current" />}
      {clear
        ? words.rowsClear(hour(from), hour(to), format.dayMonth(southern ? JUNE : DECEMBER))
        : words.rowsShade(shade.rows, format.roofLength(shade.needsM, units, false))}
    </span>
  );
}
/**
 * What a row's height asks for, said the moment it stands that high: an engineer's sign on a tall frame,
 * and bolts where it is too high for its blocks.
 */
function HighLines({
  numbers: { tall, tooHighForBlocks },
  ...said
}: Parameters<typeof ShadeLine>[0]) {
  const wordsOf = useLineWords(said);
  const lines = [
    tall === null ? null : wordsOf({ kind: 'engineer', ...tall }, false),
    tooHighForBlocks ? said.words.rowTooHigh : null,
  ].filter((line) => line !== null);
  return lines.map((line) => (
    <span key={line} className="hg-row-shade" data-clear="false" role="status">
      <ShellGlyph name="alert-triangle" size="sm" tone="current" />
      {line}
    </span>
  ));
}

/** The shortest day of each half of the world; the year is never shown. */
const DECEMBER = '2026-12-21';
const JUNE = '2026-06-21';

/**
 * Tilt and gaps (`T-M05-004`, S33, R26): the row in hand's numbers on their sliders. The model moves with
 * each; *Use for all rows* gives every row the same.
 */
export function StudioRowNumbers({
  row,
  numbers,
  moves,
  units,
  entry,
  words,
  footRef,
}: {
  row: RowInBar;
  numbers: RowNumbersView;
  moves: RowMoves;
  units: MeasurementSystem;
  entry: NumberEntryPick;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const textOf = useNumberText(units);
  const { panel } = words;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card"
      data-part="numbers"
      aria-label={panel.rowNumbers}
    >
      <div className="hg-panels-head">
        <span className="hg-panels-names">
          <span className="hg-panels-title">{rowsName(row, panel)}</span>
          <span className="hg-panels-line">{panel.rowNumbersHeld(row.hold)}</span>
        </span>
        <IconButton label={words.closeCard} variant="ghost" onClick={() => moves.setMode('row')}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </div>
      <div className="hg-row-numbers">
        {numbers.numbers.map((number) => (
          <StudioNumberLine
            key={number.key}
            name={panel.rowNumber(number.key, numbers.sloped)}
            text={textOf(number.key)}
            slide={number}
            typed={rowNumberTyped(number, units)}
            entry={entry}
            words={words}
            onSlide={(value) => moves.slideNumber(number.key, value)}
            onKeep={moves.keepNumber}
            onSet={(value) => moves.setNumber(number.key, value)}
          />
        ))}
      </div>
      <div className="hg-row-numbers-foot">
        <Switch checked={numbers.forAll} label={panel.rowForAll} onChange={moves.useForAll} />
        <ShadeLine {...{ numbers, units }} words={panel} />
        <HighLines {...{ numbers, units }} words={panel} />
      </div>
    </section>
  );
}
