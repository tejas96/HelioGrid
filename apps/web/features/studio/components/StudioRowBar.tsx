'use client';
import type { RowInBar, RowMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';

interface BarFacts {
  readonly row: RowInBar;
  readonly moves: RowMoves;
  readonly words: StudioCanvasWords['panel'];
  readonly phone: boolean;
}

/** While a hand holds the row, or its panels have their − and +: one line, so the roof keeps the screen. */
function RowLine({ row, moves, words, phone }: BarFacts) {
  if (row.mode === 'panels') {
    return (
      <span className="hg-panels-pill hg-row-line" data-mode="panels">
        <span>{words.rowTouch(phone)}</span>
        <b aria-live="polite">{words.panels(row.inAll)}</b>
        <Button variant="primary" size="md" onClick={() => moves.setMode('row')}>
          {words.rowDone}
        </Button>
      </span>
    );
  }
  return (
    <span className="hg-panels-pill hg-row-line">
      {row.holds === 'move' ? (
        <span>{words.rowDrag(phone)}</span>
      ) : (
        <b>{words.panels(row.count)}</b>
      )}
    </span>
  );
}

/**
 * The row in hand at the foot (`T-M05-004`, S23, G10): how many panels, what size and tilt, and every
 * act a hand on the model does not do — its panels one by one, another panel, a quarter turn, a copy,
 * a split, the lock, and Delete.
 */
export function StudioRowBar(facts: BarFacts) {
  const { row, moves, words } = facts;
  const format = useFormat();
  if (row.mode === 'panels' || row.holds !== null) return <RowLine {...facts} />;
  const { locked } = row;
  const tilt = format.number(row.tiltDeg);
  return (
    <fieldset
      className="hg-studio-object-bar hg-row-bar"
      aria-label={words.rowOf(row.count)}
      data-acts
    >
      <span className="hg-studio-object-bar-name">
        {words.rowOf(row.count)}
        <span className="hg-studio-object-bar-size">
          {words.rowFigures(format.number(row.kwp), tilt)}
        </span>
      </span>
      <IconButton label={words.rowPanels} disabled={locked} onClick={() => moves.setMode('panels')}>
        <ShellGlyph name="grid" size="md" />
      </IconButton>
      <IconButton
        label={words.rowNumbers}
        disabled={locked}
        onClick={() => moves.setMode('numbers')}
      >
        <ShellGlyph name="ruler" size="md" />
      </IconButton>
      <IconButton label={words.rowOther} disabled={locked} onClick={moves.otherPanel}>
        <ShellGlyph name="solar-panel" size="md" />
      </IconButton>
      <IconButton label={words.rowTurn} disabled={locked} onClick={moves.quarterTurn}>
        <ShellGlyph name="turn" size="md" />
      </IconButton>
      <IconButton label={words.rowCopy} onClick={moves.copyRow}>
        <ShellGlyph name="copy" size="md" />
      </IconButton>
      <IconButton label={words.rowSplit} disabled={locked || !row.splits} onClick={moves.splitRow}>
        <ShellGlyph name="columns" size="md" />
      </IconButton>
      <IconButton label={words.rowLock} pressed={locked} onClick={() => moves.lockRow(!locked)}>
        <ShellGlyph name="lock" size="md" />
      </IconButton>
      <IconButton label={words.rowDelete} disabled={locked} onClick={moves.deleteRow}>
        <ShellGlyph name="trash" size="md" />
      </IconButton>
    </fieldset>
  );
}
