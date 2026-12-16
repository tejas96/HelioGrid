'use client';
import type { TranslatedText } from '@heliogrid/contracts';
import type { SteelMoves, SteelRoofMoves } from '@heliogrid/data/react';
import type {
  MeasurementSystem,
  SteelCardNote,
  SteelNoteKind,
  SteelNoteSet,
} from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import type { Ref } from 'react';
import { useNoteLine } from './steel-note-line';

/** One glyph, one meaning, for each kind of note. */
const NOTE_GLYPH: Readonly<Record<SteelNoteKind, ShellGlyphName>> = {
  no_drill: 'blocked',
  beams: 'columns',
  tall: 'steps',
  slab: 'ruler',
  cyclones: 'wind',
  blocks: 'grid',
  moved: 'move',
  stuck: 'alert-triangle',
  signed: 'pencil',
  not_made: 'minus-circle',
  floor_level: 'slab',
  coat: 'roller',
};

/**
 * *Set it* beside a note a person answers: the floor's sheet, or the question of the beams below.
 * Nothing for a note that only says something (`kind` absent).
 */
function SetIt({
  kind,
  roofs,
  label,
}: {
  kind: SteelNoteSet | undefined;
  roofs: SteelRoofMoves;
  label: TranslatedText;
}) {
  if (kind === undefined) return null;
  return (
    <span className="hg-steel-note-set">
      <Button variant="ghost" size="sm" onClick={() => roofs.setNote(kind)}>
        {label}
      </Button>
    </span>
  );
}

/**
 * Every note of the steel, the most serious first (`T-M05-005`, `M22`): what the app took as true, and
 * one plain line on what each means. A note a person answers has *Set it*, which opens the place it is
 * set and comes back here; a note that only says something has none. *Done* closes them; the card or
 * More comes back.
 */
export function StudioSteelNotes({
  notes,
  sets,
  moves,
  roofs,
  editable,
  words,
  units,
  footRef,
}: {
  notes: readonly SteelCardNote[];
  /** The kinds among them a person answers. */
  sets: readonly SteelNoteSet[];
  moves: SteelMoves;
  roofs: SteelRoofMoves;
  /** The reader may change the design: only then is a note set from here. */
  editable: boolean;
  words: StudioCanvasWords;
  units: MeasurementSystem;
  footRef: Ref<HTMLElement> | null;
}) {
  const lineOf = useNoteLine(words.steel, units);
  const title = words.steel.notesTitle(notes.length);
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-notes"
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
          </span>
        </div>
        <ul className="hg-steel-notes">
          {notes.map((note) => (
            <li key={note.kind} className="hg-steel-note">
              <ShellGlyph name={NOTE_GLYPH[note.kind]} size="md" tone="current" />
              <span className="hg-steel-note-said">
                <span className="hg-steel-note-line">{lineOf(note)}</span>
                <span className="hg-panels-line">{words.steel.noteWhy(note)}</span>
              </span>
              <SetIt
                kind={editable ? sets.find((one) => one === note.kind) : undefined}
                roofs={roofs}
                label={words.steel.noteSetIt}
              />
            </li>
          ))}
        </ul>
        <div className="hg-panels-foot">
          <span className="hg-panels-acts">
            <Button variant="primary" size="md" onClick={moves.close}>
              {words.steel.done}
            </Button>
          </span>
        </div>
      </div>
    </section>
  );
}
