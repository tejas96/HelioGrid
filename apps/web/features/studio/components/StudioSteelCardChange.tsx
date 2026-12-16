'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import { type SteelCardView, type SteelMoves, steelLengthTypingOf } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import { SteelFrameArt, SteelSectionArt } from './StudioSteelArt';
import { StudioSteelNumber } from './StudioSteelNumber';

type Change = NonNullable<SteelCardView['change']>;

/**
 * The card over steel that stands (`T-M05-005`, `M18`): *As now* the first tile, the legs apart at most
 * the new steel takes, and a yes that names the legs before and after. Nothing is saved before the yes.
 */

/** *As now*: the steel as it stands, first of the tiles; a press keeps it and closes the card. */
export function AsNowTile({
  change,
  words,
  onKeep,
}: {
  change: Change;
  words: StudioCanvasWords['steel'];
  onKeep: () => void;
}) {
  const format = useFormat();
  const { now } = change;
  const kg = now.kg === null ? null : format.withUnit(Math.round(now.kg), 'kg');
  const legs = now.legs === null || now.legs === 0 ? null : words.legs(now.legs);
  const said = words.card.change;
  return (
    <Pressable
      className="hg-steel-tile"
      data-now="true"
      accessibilityLabel={kg === null ? said.asNow : said.asNowSaid(kg, legs ?? '')}
      onPress={onKeep}
    >
      <span className="hg-steel-tile-art">
        {now.size === null ? null : <SteelSectionArt size={now.size} />}
        {now.frame === null ? null : <SteelFrameArt frame={now.frame} />}
      </span>
      <span className="hg-steel-tile-name">
        <span>{said.asNow}</span>
      </span>
      <span className="hg-steel-tile-line" aria-busy={kg === null}>
        {kg === null ? <span className="hg-panel-bone" /> : <b>{kg}</b>}
        {legs === null ? null : <span>{legs}</span>}
      </span>
    </Pressable>
  );
}

/** The legs apart at most the new steel takes, with *Now* marked where it stands (`M18`). */
export function ChangeSpan({
  change,
  moves,
  words,
  units,
}: {
  change: Change;
  moves: Pick<SteelMoves, 'cardSpan'>;
  words: StudioCanvasWords;
  units: MeasurementSystem;
}) {
  const { span } = change;
  return (
    <StudioSteelNumber
      name={words.steel.marks.number('span')}
      length={span}
      units={units}
      typing={steelLengthTypingOf(units)}
      words={{ ...words, marks: words.steel.marks }}
      now={{ metres: span.now, label: words.steel.card.change.now }}
      onSet={moves.cardSpan}
      onAuto={() => moves.cardSpan(null)}
    />
  );
}

/** "Change 64 to 56 legs" where the legs change; `null`: the yes keeps its own words. */
export function useChangeYes(
  change: Change | null,
  words: StudioCanvasWords['steel'],
): TranslatedText | null {
  const format = useFormat();
  const from = change?.now.legs ?? null;
  const to = change?.legsThen ?? null;
  if (from === null || to === null || from === to) return null;
  return words.card.change.legs(format.number(from), to);
}

/**
 * What the card says while a part of it is not in: the storm facts still read or not read, so block
 * feet start plain (*Try again*); a frame the maker could not make, so the yes waits (*Try again*).
 */
export function CardSaid({
  card,
  moves,
  words,
}: {
  card: SteelCardView;
  moves: Pick<SteelMoves, 'weatherAgain' | 'retry'>;
  words: StudioCanvasWords['steel'];
}) {
  return (
    <>
      {card.storm === null ? null : (
        <div className="hg-steel-notes-row" role="status">
          <ShellGlyph name={card.storm === 'failed' ? 'cloud-off' : 'wind'} size="md" />
          <span className="hg-steel-notes-said">
            <span>{words.card.storm(card.storm === 'failed')}</span>
          </span>
          {card.storm === 'failed' ? (
            <Button variant="ghost" size="sm" onClick={moves.weatherAgain}>
              {words.retry}
            </Button>
          ) : null}
        </div>
      )}
      {card.failed ? (
        <div className="hg-steel-notes-row" data-asks="true" role="alert">
          <ShellGlyph name="alert-triangle" size="md" tone="current" />
          <span className="hg-steel-notes-said">
            <b>{words.card.yesWaits}</b>
          </span>
          <Button variant="ghost" size="sm" onClick={moves.retry}>
            {words.retry}
          </Button>
        </div>
      ) : null}
    </>
  );
}
