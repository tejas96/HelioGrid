'use client';
import type { SteelBarActs, SteelRowsMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Pressable, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import { useEffect } from 'react';

/** An arrow key moves a picked part this far, with Shift this little (§13). */
const STEP_M = 0.05;
const FINE_M = 0.01;

/** One act on the picked part: its glyph over its word, a whole finger tall. */
function Tool({
  glyph,
  label,
  disabled = false,
  onPress,
}: {
  glyph: ShellGlyphName;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      className="hg-steel-place"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
    >
      <span className="hg-steel-place-glyph">
        <ShellGlyph name={glyph} size="md" tone="current" />
      </span>
      <span>{label}</span>
    </Pressable>
  );
}

/** A key typed into a field is the field's, never a move of the part. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** Which way an arrow key moves a part: up and right on, down and left back; `0` for any other key. */
const wayOf = (key: string): number => {
  if (key === 'ArrowUp' || key === 'ArrowRight') return 1;
  return key === 'ArrowDown' || key === 'ArrowLeft' ? -1 : 0;
};

/** A part moved by an arrow key: a purlin up its panel, a join or a beam along the row. */
function nudged(acts: SteelBarActs, moves: SteelRowsMoves, by: number) {
  if (acts.kind === 'purlin') moves.purlinBy(by);
  if (acts.kind === 'join') moves.joinBy(by);
  if (acts.kind === 'beam') moves.beamBy(by > 0 ? 1 : -1);
}

/** A part taken out by Delete, where it may go. */
function dropped(acts: SteelBarActs, moves: SteelRowsMoves) {
  if (acts.kind === 'purlin' && acts.canDrop) moves.purlinDrop();
  if (acts.kind === 'brace') moves.braceDrop();
  if (acts.kind === 'join' && acts.drop !== null) moves.joinDrop();
  if (acts.kind === 'beam') moves.beamDrop();
}

/**
 * The keys of a picked part that is no leg (§13): the arrows move a purlin up or down the panel and a
 * join or a beam along the row, 5 cm, 1 cm with Shift; Delete takes it out where it may go.
 */
function usePartKeys(acts: SteelBarActs | null, moves: SteelRowsMoves, editable: boolean) {
  useEffect(() => {
    if (acts === null || !editable) return;
    const onKey = (event: KeyboardEvent) => {
      if (typing(event.target)) return;
      const way = wayOf(event.key);
      if (way !== 0) {
        event.preventDefault();
        nudged(acts, moves, way * (event.shiftKey ? FINE_M : STEP_M));
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        dropped(acts, moves);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [acts, moves, editable]);
}

/**
 * The acts of a picked part that is no leg, in the part's pill (`T-M05-005`, `M10`, `M14`, `M15`,
 * `E29`): a purlin moved up or down its panel, one more, or one less; a brace copied to the next bay or
 * taken out; a long bar's join moved along the row or taken out — grey where a bar is only so long; a
 * beam moved a line along or taken away.
 */
export function StudioSteelSheetActs({
  acts,
  moves,
  words,
  editable,
  barM,
}: {
  acts: SteelBarActs;
  moves: SteelRowsMoves;
  words: StudioCanvasWords;
  editable: boolean;
  /** A stock bar, in the reader's units: what a join that stays says. */
  barM: string;
}) {
  usePartKeys(acts, moves, editable);
  if (!editable) return null;
  const own = words.steel.rows.act;
  const out = words.steel.hand.act.out;
  return (
    <span className="hg-steel-picked-acts" role="toolbar" aria-label={words.steel.hand.acts}>
      {acts.kind === 'purlin' ? (
        <>
          <Tool glyph="chevron-up" label={own.up} onPress={() => moves.purlinBy(STEP_M)} />
          <Tool glyph="arrow-down" label={own.down} onPress={() => moves.purlinBy(-STEP_M)} />
          <Tool glyph="plus" label={own.addOne} onPress={moves.purlinAdd} />
          <Tool glyph="trash" label={out} disabled={!acts.canDrop} onPress={moves.purlinDrop} />
        </>
      ) : null}
      {acts.kind === 'brace' ? (
        <>
          {acts.canCopy ? (
            <Tool glyph="copy" label={words.steel.hand.act.copy} onPress={moves.braceCopy} />
          ) : null}
          <Tool glyph="trash" label={out} onPress={moves.braceDrop} />
        </>
      ) : null}
      {acts.kind === 'join' ? (
        <>
          <Tool glyph="chevron-left" label={own.back} onPress={() => moves.joinBy(-STEP_M)} />
          <Tool glyph="chevron-right" label={own.on} onPress={() => moves.joinBy(STEP_M)} />
          <Tool
            glyph="trash"
            label={acts.drop === null ? own.barIs(barM) : out}
            disabled={acts.drop === null}
            onPress={moves.joinDrop}
          />
        </>
      ) : null}
      {acts.kind === 'beam' ? (
        <>
          <Tool
            glyph="chevron-left"
            label={own.back}
            disabled={!acts.canMove[0]}
            onPress={() => moves.beamBy(-1)}
          />
          <Tool
            glyph="chevron-right"
            label={own.on}
            disabled={!acts.canMove[1]}
            onPress={() => moves.beamBy(1)}
          />
          <Tool glyph="trash" label={out} onPress={moves.beamDrop} />
        </>
      ) : null}
    </span>
  );
}

/**
 * What the pill's second line says of a part that is no leg: a purlin's section and its pieces, a
 * join's distance from a leg, a beam's section and its bolts, a brace's bay or line; `null` for none.
 */
export function steelBarSaid(
  acts: SteelBarActs | null,
  section: string | null,
  words: StudioCanvasWords['steel']['rows']['act'],
  length: (metres: number) => string,
): string | null {
  if (acts === null) return null;
  switch (acts.kind) {
    case 'purlin':
      return section === null
        ? null
        : words.purlinSaid(section, acts.lengths.map(length).join(' + '));
    case 'brace':
      return acts.way === 'along' ? words.bayBrace : words.lineBrace;
    case 'join':
      return words.fromLeg(length(acts.fromLegM));
    case 'beam':
      return section === null
        ? words.beamFree
        : words.beamSaid(section, acts.bolt.n, `M${acts.bolt.d}`);
    case 'rod':
      return null;
  }
}

/** The pill's name of a part the maker's list names no better: a long bar's join. */
export const steelBarName = (
  acts: SteelBarActs | null,
  words: StudioCanvasWords['steel']['rows']['act'],
) => (acts?.kind === 'join' ? words.join : null);
