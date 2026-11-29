'use client';
import type { SteadyStudio } from '@heliogrid/data/react';
import type { RoofBar } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, Text, useFormat } from '@heliogrid/ui';
import { roofWordsShown } from './roof-words-shown';
import { picturePillOf } from './StudioPicturePills';

interface PillFacts {
  readonly studio: SteadyStudio;
  readonly words: StudioCanvasWords;
}

/** The magnet: pressed while on. One tap turns it off for every corner, drawn or dragged. */
export function MagnetSwitch({
  studio,
  words,
}: {
  studio: Pick<SteadyStudio, 'magnet' | 'moves'>;
  words: StudioCanvasWords;
}) {
  return (
    <span className="hg-studio-magnet">
      <IconButton label={words.magnet} pressed={studio.magnet} onClick={studio.moves.toggleMagnet}>
        <ShellGlyph name="magnet" size="md" tone="current" />
      </IconButton>
    </span>
  );
}

/**
 * The foot while drawing: one slim pill, no sentence, so the map keeps its room — Type the size
 * before the first corner, and Close shape once the shape can close; the magnet is in the left
 * tool column. A refusal is the tag by the line, and is read out here.
 */
export function DrawPill({
  bar,
  studio,
  words,
}: PillFacts & { bar: Extract<RoofBar, { kind: 'drawing' }> }) {
  const format = useFormat();
  const shown = roofWordsShown(format, studio.units, studio.startHeightM, studio.roofNames);
  const refusal = bar.refused === null ? null : words.drawRefusal(bar.refused, shown);
  return (
    <>
      {/* A face drawn by hand is named by its number on its roof (board 5.10). */}
      {bar.face === null ? null : (
        <span className="hg-studio-pill-text">{words.faceDrawing(bar.face)}</span>
      )}
      {/* Before the first corner, typing the size is one tap away; the first corner takes it away. */}
      {bar.hint ? (
        <Button variant="secondary" size="md" onClick={studio.moves.typeSize}>
          {words.typeSize}
        </Button>
      ) : null}
      {/* Follow, only while it can act: the shared wall's corners, and the roof closes (board 8). */}
      {bar.follow === null ? null : (
        <Button variant="secondary" size="md" onClick={studio.moves.follow}>
          {words.follow(bar.follow, shown.roofName)}
        </Button>
      )}
      {bar.canClose ? (
        <Button
          variant="primary"
          size="md"
          icon={<ShellGlyph name="check" size="sm" />}
          onClick={studio.moves.close}
        >
          {words.closeShape}
        </Button>
      ) : null}
      <span role="status" className="hg-studio-pill-status">
        {refusal === null ? null : <Text spokenOnly>{`${refusal.title}. ${refusal.line}`}</Text>}
      </span>
    </>
  );
}

/** Type the size: Place roof alone, off while the card cannot place its roof. */
export function TypingPill({ studio, words }: PillFacts) {
  return (
    <Button
      variant="primary"
      size="md"
      disabled={studio.sizeCard?.placeable !== true}
      icon={<ShellGlyph name="check" size="sm" />}
      onClick={studio.moves.placeRoof}
    >
      {words.placeRoof}
    </Button>
  );
}

/**
 * The pill the foot shows instead of the bar, for an editor in the top view: while drawing or while
 * the size card is open; `null` when the bar shows. On a phone with the
 * card's boxes open the keyboard covers the foot, so Place roof is the card's and the foot is empty.
 */
export function pillOf(
  studio: SteadyStudio,
  words: StudioCanvasWords,
  off: boolean,
  phone: boolean,
) {
  const { bar } = studio;
  if (off || studio.editing.kind !== 'editor') return null;
  const picture = picturePillOf(studio, words);
  if (picture !== null) return picture;
  if (bar?.kind === 'drawing') return <DrawPill bar={bar} studio={studio} words={words} />;
  if (bar?.kind === 'typing') {
    return phone && studio.sizeCard?.boxes ? null : <TypingPill studio={studio} words={words} />;
  }
  return null;
}

/** Before the first corner, one line says what to do; the first tap takes it away. */
export function DrawHint({ studio, words }: PillFacts) {
  return studio.bar?.kind === 'drawing' && studio.bar.hint ? (
    <p className="hg-studio-glass hg-studio-hint">{words.drawHint}</p>
  ) : null;
}
