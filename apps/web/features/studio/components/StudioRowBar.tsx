'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { RowInBar, RowMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, useFormat } from '@heliogrid/ui';

interface BarFacts {
  readonly row: RowInBar;
  readonly moves: RowMoves;
  readonly words: StudioCanvasWords['panel'];
  readonly phone: boolean;
}

/** What is in hand: a row of so many panels, or so many rows. */
export const rowsName = (row: Pick<RowInBar, 'rows' | 'count'>, words: BarFacts['words']) =>
  row.rows > 1 ? words.rowsOf(row.rows) : words.rowOf(row.count);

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
      {row.holds === 'move' && row.rows === 1 ? (
        <span>{words.rowDrag(phone)}</span>
      ) : (
        <b>{words.panels(row.count)}</b>
      )}
    </span>
  );
}

/** Several rows are to be picked and none is yet: what the press does, *Pick all*, and the way out. */
export function StudioPickPill({
  moves,
  onClose,
  close,
  words,
  phone,
}: Omit<BarFacts, 'row'> & { onClose: () => void; close: TranslatedText }) {
  return (
    <span className="hg-panels-pill hg-row-line" data-mode="pick">
      <span>{words.pickAsk(phone)}</span>
      <Button variant="secondary" size="md" onClick={moves.pickAll}>
        {words.pickAll}
      </Button>
      <IconButton label={close} variant="ghost" onClick={onClose}>
        <ShellGlyph name="close" size="md" />
      </IconButton>
    </span>
  );
}

/**
 * The row in hand at the foot (`T-M05-004`, S23, G10): how many panels, what size and tilt, and every
 * act a hand on the model does not do — its panels one by one, another panel, a quarter turn, a copy,
 * a split, the lock, and Delete. Of several rows (S31) each act is for them all.
 */
export function StudioRowBar(facts: BarFacts & { picking: boolean }) {
  const { row, moves, words, picking } = facts;
  const format = useFormat();
  if (row.mode === 'panels' || row.holds !== null) return <RowLine {...facts} />;
  const { locked } = row;
  const many = row.rows > 1;
  const name = rowsName(row, words);
  const kwp = format.number(row.kwp);
  return (
    <fieldset className="hg-studio-object-bar hg-row-bar" aria-label={name} data-acts>
      <span className="hg-studio-object-bar-name">
        {name}
        <span className="hg-studio-object-bar-size">
          {many
            ? words.rowsFigures(row.count, kwp)
            : words.rowFigures(kwp, format.number(row.tiltDeg))}
        </span>
      </span>
      {picking ? (
        <IconButton label={words.pickAll} onClick={moves.pickAll}>
          <ShellGlyph name="check-check" size="md" />
        </IconButton>
      ) : null}
      {many ? null : (
        <IconButton
          label={words.rowPanels}
          disabled={locked}
          onClick={() => moves.setMode('panels')}
        >
          <ShellGlyph name="grid" size="md" />
        </IconButton>
      )}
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
      {many ? null : (
        <IconButton
          label={words.rowSplit}
          disabled={locked || !row.splits}
          onClick={moves.splitRow}
        >
          <ShellGlyph name="columns" size="md" />
        </IconButton>
      )}
      <IconButton label={words.rowLock} pressed={locked} onClick={() => moves.lockRow(!locked)}>
        <ShellGlyph name="lock" size="md" />
      </IconButton>
      <IconButton
        label={many ? words.rowsDelete : words.rowDelete}
        disabled={locked}
        onClick={moves.deleteRow}
      >
        <ShellGlyph name="trash" size="md" />
      </IconButton>
    </fieldset>
  );
}
