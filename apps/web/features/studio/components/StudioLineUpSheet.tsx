'use client';
import type { LineUpScreen } from '@heliogrid/data/react';
import {
  type GroundPoint,
  LINE_UP_COMPARE_STEP,
  LINE_UP_SHIFT_MAX_M,
  type LineUpEdges,
  type MeasurementSystem,
} from '@heliogrid/domain';
import { type StudioCanvasWords, sliderWords } from '@heliogrid/i18n';
import { useTranslate } from '@heliogrid/i18n/react';
import { Button, IconButton, ShellGlyph, Slider, useFormat } from '@heliogrid/ui';
import { type Ref, useEffect, useRef } from 'react';
import { NudgeCross } from './NudgeCross';

const PER_CENT = 100;
const TENTHS = 10;
/** An arrow's way counts toward a limit once it leans that way more than this. */
const LEANS = 0.5;

/** An arrow that way would pass the limit: it is off. */
function offWayOf(edges: LineUpEdges) {
  return (way: GroundPoint) =>
    (way.north > LEANS && edges.north) ||
    (way.north < -LEANS && edges.south) ||
    (way.east > LEANS && edges.east) ||
    (way.east < -LEANS && edges.west);
}

/**
 * Line up the picture (`T-M05-002`, RFC "Line up the true-position picture in 2D", board v7 frames
 * 4, 5, 8–10, 13): the studio's short sheet at the foot — the roof sheet's own, so nothing is new
 * to learn — with the photo's offset and the 10 cm cross, Compare, and Back to automatic, Match a
 * corner and Done. The lines never move; the photo moves under them. On a phone it spans the foot,
 * every control 44 px, Back to automatic beside the line.
 */
export function StudioLineUpSheet({
  lineUp,
  words,
  units,
  phone,
  turnOf,
  footRef,
}: {
  lineUp: LineUpScreen;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  phone: boolean;
  /** The view's turn from north up, in radians: the arrows move the way they point. */
  turnOf: () => number;
  /** The foot the camera measures: the sheet holds it. */
  footRef: Ref<HTMLDivElement> | null;
}) {
  const t = useTranslate();
  const format = useFormat();
  const title = useRef<HTMLSpanElement>(null);
  const { sheet, moves, shown, status } = lineUp;
  const open = sheet.open && sheet.match === null;
  useEffect(() => {
    if (open) title.current?.focus();
  }, [open]);
  if (!open || status === null) return null;
  const length = (metres: number) =>
    format.roofHeight(Math.round(Math.abs(metres) * TENTHS) / TENTHS, units);
  const reach = format.roofHeight(LINE_UP_SHIFT_MAX_M, units);
  const handMoved = status === 'by_hand';
  const back = (
    <Button variant="ghost" size="sm" disabled={!handMoved} onClick={moves.back}>
      {words.siteMapBack}
    </Button>
  );
  return (
    <div
      ref={footRef}
      className="hg-studio-glass hg-roof-sheet hg-line-up-sheet"
      data-room={phone ? 'phone' : 'desktop'}
      role="dialog"
      aria-label={words.lineUpTitle}
    >
      <div className="hg-roof-sheet-head">
        <span className="hg-roof-sheet-names hg-line-up-names">
          <span ref={title} className="hg-roof-sheet-title hg-focus-target" tabIndex={-1}>
            {words.lineUpTitle}
          </span>
          <span className="hg-line-up-line">
            <span className="hg-roof-sheet-line" role="status">
              {words.lineUpLine(lineUp.line, reach)}
            </span>
            {phone ? back : null}
          </span>
        </span>
        <span className="hg-roof-sheet-close">
          <IconButton label={words.sheetClose} variant="ghost" onClick={moves.close}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </span>
      </div>
      <div className="hg-line-up-row" data-row="offset">
        <span className="hg-line-up-label">{words.lineUpMoved}</span>
        <span className="hg-line-up-offset">
          <span>{words.lineUpNorth(length(shown.north), shown.north >= 0)}</span>
          <span>{words.lineUpEast(length(shown.east), shown.east >= 0)}</span>
        </span>
        <NudgeCross
          name={words.lidarNudge}
          labels={{
            up: words.siteMapUp,
            down: words.siteMapDown,
            left: words.siteMapLeft,
            right: words.siteMapRight,
          }}
          turnOf={turnOf}
          onNudge={moves.nudge}
          offWay={offWayOf(lineUp.edges)}
          showName={false}
        />
      </div>
      <div className="hg-line-up-row" data-row="compare">
        <Slider
          value={Math.round(sheet.compare * PER_CENT)}
          min={0}
          max={PER_CENT}
          step={LINE_UP_COMPARE_STEP * PER_CENT}
          label={words.lineUpCompare}
          format={(value) => words.sitePercent(format.number(value))}
          words={sliderWords(t)}
          onInput={(value) => moves.compare(value / PER_CENT)}
          onCommit={(value) => moves.compare(value / PER_CENT)}
        />
      </div>
      <div className="hg-roof-sheet-acts hg-line-up-acts">
        {phone ? null : back}
        <span className="hg-line-up-main">
          <Button
            variant="secondary"
            size="sm"
            icon={<ShellGlyph name="recentre" size="sm" tone="current" />}
            onClick={moves.match}
          >
            {words.lineUpMatch}
          </Button>
          <Button variant="primary" size="sm" onClick={moves.close}>
            {words.sheetDone}
          </Button>
        </span>
      </div>
    </div>
  );
}
