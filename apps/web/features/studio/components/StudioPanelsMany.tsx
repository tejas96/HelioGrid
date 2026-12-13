'use client';
import type { PanelCardView, PanelsMoves } from '@heliogrid/data/react';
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
import { useRef, useState } from 'react';
import { boxOnDigit } from './slider-digit';

/** Two words under the slider stand at least this far apart, on a track about this long. */
const WORD_ROOM_PX = 42;
const TRACK_PX = { wide: 205, phone: 250 };
/** Where two words would meet, the one a person looks for first keeps its place. */
const WORD_ORDER = ['bill', 'raise', 'load', 'incentive'] as const;

/** The slider's points: each keeps its mark, and its word only where it has room beside the others. */
function useTicks(card: PanelCardView, words: StudioCanvasWords['panel'], phone: boolean) {
  const format = useFormat();
  const px = (phone ? TRACK_PX.phone : TRACK_PX.wide) / Math.max(card.fits - 1, 1);
  const worded = new Set<string>();
  const stands: number[] = [];
  for (const what of WORD_ORDER) {
    const tick = card.ticks.find((one) => one.what === what);
    if (tick === undefined) continue;
    const x = (tick.count - 1) * px;
    if (stands.some((other) => Math.abs(other - x) < WORD_ROOM_PX)) continue;
    stands.push(x);
    worded.add(what);
  }
  return card.ticks.map(({ count, what, kw }): SliderTick => {
    const label = words.tick(what, kw === null ? '' : format.number(kw));
    return worded.has(what) ? { value: count, label } : { value: count };
  });
}

/**
 * How many (`T-M05-004`, S1, §7.7): the slider first, one panel a step, with the points a person cares
 * about under it; the small keyboard turns it into two boxes that follow each other, panels and kWp. A
 * digit typed on the slider opens the panels' box, because the slider counts panels.
 */
export function StudioPanelsMany({
  card,
  moves,
  words,
  phone,
}: {
  card: PanelCardView;
  moves: PanelsMoves;
  words: StudioCanvasWords['panel'];
  phone: boolean;
}) {
  const t = useTranslate();
  const ticks = useTicks(card, words, phone);
  const waits = card.status !== 'laid';
  const [asked, setAsked] = useState<{
    readonly box: 'panels' | 'kwp';
    readonly digit: string | null;
  }>({
    box: 'kwp',
    digit: null,
  });
  const times = useRef(0);
  const type = (box: 'panels' | 'kwp', digit: string | null) => {
    times.current += 1;
    setAsked({ box, digit });
    moves.typeHowMany(true);
  };
  const onKeyDown = boxOnDigit(card.typing, (digit) => type('panels', digit));
  const focusOf = (box: 'panels' | 'kwp') => (asked.box === box ? { focusRequest: 1 } : {});
  const draftOf = (box: 'panels' | 'kwp') =>
    asked.box === box && asked.digit !== null ? { startDraft: asked.digit } : {};
  return (
    <fieldset className="hg-panels-many" aria-label={words.howMany} onKeyDown={onKeyDown}>
      <span className="hg-panels-many-head">
        <span className="hg-panels-line">{words.howMany}</span>
        {card.typing ? null : waits ? (
          <span className="hg-panel-bone" data-short="true" />
        ) : (
          <b className="hg-panels-count">{words.panels(card.count)}</b>
        )}
        <IconButton
          label={card.typing ? words.slideSize : words.typeSize}
          variant="ghost"
          pressed={card.typing}
          disabled={waits}
          onClick={() => (card.typing ? moves.typeHowMany(false) : type('kwp', null))}
        >
          <ShellGlyph name="keyboard" size="md" />
        </IconButton>
      </span>
      {card.typing ? (
        <span className="hg-panels-boxes">
          <NumberField
            label={words.panelsBox}
            labelSpokenOnly
            value={card.count}
            min={1}
            max={card.fits}
            step={1}
            precision={0}
            unit={words.panelsUnit}
            density="functional"
            steppers={false}
            commits="as-typed"
            words={numberFieldWords(t)}
            {...focusOf('panels')}
            {...draftOf('panels')}
            onCommit={moves.wantPanels}
          />
          <NumberField
            label={words.kwpBox}
            labelSpokenOnly
            value={card.kwp}
            min={0}
            max={card.fitsKwp}
            step={0.1}
            precision={1}
            unit="kWp"
            density="functional"
            steppers={false}
            commits="as-typed"
            words={numberFieldWords(t)}
            {...focusOf('kwp')}
            onCommit={moves.wantKwp}
          />
        </span>
      ) : (
        <Slider
          value={waits ? 1 : card.count}
          min={1}
          max={Math.max(card.fits, 1)}
          step={1}
          nudge="step"
          label={words.howMany}
          labelSpokenOnly
          disabled={waits || card.fits <= 1}
          format={(count) => words.panels(count)}
          words={sliderWords(t)}
          ticks={waits ? [] : ticks}
          onInput={moves.wantPanels}
        />
      )}
    </fieldset>
  );
}
