'use client';
import {
  type SteadyStudio,
  type SteelHeightFigure,
  type SteelHeightSheet,
  steelLengthTypingOf,
} from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import type { NumberEntryPick } from './StudioNumberLine';
import { StudioSteelNumber } from './StudioSteelNumber';
import { StudioSteelPartFoot } from './StudioSteelPartFoot';
import { StudioSteelPartScope } from './StudioSteelPartScope';

type HeightStudio = Pick<SteadyStudio, 'steel' | 'canUndo' | 'moves' | 'units' | 'numberEntry'>;

/** The side view's room, and its margin round the drawing, in its own units. */
const VIEW = { w: 320, h: 132, pad: 26 } as const;
/** Gaps of the drawing: the floor's ends, a leg's length beside it, the low edge's size line and its words. */
const GAP = { floor: 4, beside: 5, dim: 8, words: 10, lift: 6 } as const;
/** The smallest span the drawing is scaled for, so a row of one leg is drawn too. */
const LEAST_M = 0.1;
/** A low edge this near the rule's least is at it. */
const AT_LEAST_M = 1e-6;

/** The row from its side, true to size: the floor, each leg, the panels' edge and its low edge. */
function Figure({
  figure,
  said,
  tilt,
}: {
  figure: SteelHeightFigure;
  said: (metres: number) => string;
  /** The tilt in words: "15°". */
  tilt: string;
}) {
  const xs = [...figure.legs.map((leg) => leg.x), figure.panel[0][0], figure.panel[1][0]];
  const tops = [...figure.legs.map((leg) => leg.top), figure.panel[1][1], figure.lowM];
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const scale = Math.min(
    (VIEW.w - VIEW.pad * 2) / Math.max(right - left, LEAST_M),
    (VIEW.h - VIEW.pad * 2) / Math.max(...tops, LEAST_M),
  );
  const x = (metres: number) => VIEW.pad + (metres - left) * scale;
  const y = (metres: number) => VIEW.h - VIEW.pad + GAP.lift - metres * scale;
  const [low, high] = figure.panel;
  return (
    <svg className="hg-steel-figure" viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
      <line
        className="hg-steel-figure-floor"
        x1={GAP.floor}
        x2={VIEW.w - GAP.floor}
        y1={y(0)}
        y2={y(0)}
      />
      {figure.legs.map((leg) => (
        <g key={leg.x}>
          <line
            className="hg-steel-figure-leg"
            x1={x(leg.x)}
            x2={x(leg.x)}
            y1={y(0)}
            y2={y(leg.top)}
          />
          <text x={x(leg.x) + GAP.beside} y={y(leg.top / 2)}>
            {said(leg.top)}
          </text>
        </g>
      ))}
      <line
        className="hg-steel-figure-panel"
        x1={x(low[0])}
        y1={y(low[1])}
        x2={x(high[0])}
        y2={y(high[1])}
      />
      <line
        className="hg-steel-figure-dim"
        x1={x(low[0]) - GAP.dim}
        x2={x(low[0]) - GAP.dim}
        y1={y(0)}
        y2={y(low[1])}
      />
      <text x={x(low[0]) - GAP.words} y={y(low[1] / 2)} textAnchor="end">
        {said(figure.lowM)}
      </text>
      <text x={x(high[0])} y={y(high[1]) - GAP.lift} textAnchor="end">
        {tilt}
      </text>
    </svg>
  );
}

/**
 * The height of a row (`T-M05-005`, `M19`, §14 row 42): its low edge over the floor — the Panels step's
 * own number, written with its own function, so it changes in both — with a side view true to size,
 * the legs it gives, and what it does to the sun on the row behind. Under the rule's least it says the
 * least. The switch is *This row · All 11 rows*; the sheet changes the steel, so it has no ×.
 */
export function StudioSteelPartHeight({
  sheet,
  studio,
  words,
  footRef,
}: {
  sheet: SteelHeightSheet;
  studio: HeightStudio;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const { hand, marks } = words.steel;
  const { moves } = studio.steel.legs;
  const said = (metres: number) => format.steelLength(metres, studio.units);
  const entry: NumberEntryPick = {
    entry: studio.numberEntry,
    choose: studio.moves.chooseNumberEntry,
  };
  const name = hand.height.low;
  const { frontM, backM, sun } = sheet;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet hg-steel-leg-sheet hg-steel-number-sheet"
      data-part="steel-height"
      aria-label={hand.height.title(sheet.number)}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{hand.height.title(sheet.number)}</span>
          </span>
        </div>
        <div className="hg-steel-leg-body">
          {sheet.figure === null ? null : (
            <figure className="hg-steel-height-figure">
              <Figure
                figure={sheet.figure}
                said={said}
                tilt={marks.tilt(format.number(Math.round(sheet.figure.tiltDeg)))}
              />
              <figcaption className="hg-spoken-only">
                {hand.height.figure(
                  said(sheet.figure.lowM),
                  String(Math.round(sheet.figure.tiltDeg)),
                )}
              </figcaption>
            </figure>
          )}
          <StudioSteelNumber
            name={name}
            // The low edge has no automatic of its own here: the arrow back is the Panels step's.
            length={{ ...sheet.low, hand: false }}
            units={studio.units}
            typing={steelLengthTypingOf(studio.units)}
            entry={entry}
            words={{ slideIt: words.slideIt, typeIt: words.typeIt, marks }}
            onSet={moves.setHeight}
            onAuto={() => undefined}
          />
          <div className="hg-steel-height-ends">
            <span>{hand.height.least(said(sheet.leastM))}</span>
            {sheet.walkUnderM === null || sheet.walkUnderM > sheet.low.max ? null : (
              <span>{hand.height.walkUnder(said(sheet.walkUnderM))}</span>
            )}
          </div>
          {sheet.low.metres < sheet.leastM - AT_LEAST_M ? (
            <p className="hg-steel-height-under">{hand.height.under(said(sheet.leastM))}</p>
          ) : null}
          {frontM === null ? null : (
            <div className="hg-steel-height-row">
              <ShellGlyph name="utility-pole" size="md" tone="current" />
              <span>{hand.height.legs}</span>
              <b>
                {backM === null ? said(frontM) : hand.height.legsAre(said(frontM), said(backM))}
              </b>
            </div>
          )}
          {sun === null ? null : (
            <div className="hg-steel-height-row">
              <ShellGlyph name="sun" size="md" tone="current" />
              <span>{hand.height.sun}</span>
              <b>{sun.kind === 'same' ? hand.height.same : hand.height.shades(sun.rows)}</b>
            </div>
          )}
        </div>
        <StudioSteelPartScope
          scopes={['row', 'all']}
          scope={sheet.scope}
          rows={sheet.rows}
          keep={0}
          words={hand}
          onScope={moves.setScope}
        />
        <StudioSteelPartFoot
          canUndo={studio.canUndo}
          words={words}
          said={null}
          onUndo={studio.moves.undo}
          onDone={studio.steel.moves.close}
        />
      </div>
    </section>
  );
}
