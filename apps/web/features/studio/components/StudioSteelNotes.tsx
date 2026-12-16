'use client';
import type { SteelMoves } from '@heliogrid/data/react';
import type { SteelCardNote, SteelNoteKind } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import type { Ref } from 'react';
import { useNoteLine } from './StudioSteelCard';

/** One glyph, one meaning, for each kind of note (§13). */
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
  floor_level: 'layers',
  coat: 'droplet',
};

/**
 * Every note of the steel, the most serious first (`T-M05-005`, `M22`): what the app took as true, and
 * one plain line on what each means. *Done* closes them; the card or More comes back.
 */
export function StudioSteelNotes({
  notes,
  moves,
  words,
  footRef,
}: {
  notes: readonly SteelCardNote[];
  moves: SteelMoves;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
}) {
  const lineOf = useNoteLine(words.steel);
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
