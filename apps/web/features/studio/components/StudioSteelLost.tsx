'use client';
import type { SteelLostAsk } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph, type ShellGlyphName } from '@heliogrid/ui';
import type { ReactNode, Ref } from 'react';

/**
 * The question a change asks before it takes steel a person changed by hand (`T-M05-005`, §6): in the
 * step where the change was made, at its foot, alone (`E33`); in the Structure step it says the row's
 * panels now (`E05`). The change shows and is not saved: *Keep my legs* keeps what still has a panel over
 * it, *Make it new* gives the rows back to the maker, × puts the panels back. Rows that are all gone ask
 * only to go on, with the act's own word.
 */
export function StudioSteelLost({
  ask,
  words,
  structure,
  footRef,
}: {
  ask: SteelLostAsk;
  words: StudioCanvasWords;
  /** Asked in the Structure step itself. */
  structure: boolean;
  footRef: Ref<HTMLElement> | null;
}) {
  const said = words.steel.follow;
  const { lost } = ask;
  const [hand = '', ...lines] = said.askLines(lost, structure);
  return (
    <SteelAskCard
      title={said.askTitle(lost, structure)}
      part="steel-lost"
      lead={{ glyph: 'alert-triangle', line: hand }}
      {...{ lines, words, footRef }}
      onClose={ask.back}
    >
      {lost.why === 'changed' ? (
        <>
          <Button variant="ghost" size="md" onClick={() => ask.answer(true)}>
            {said.makeNew}
          </Button>
          <Button variant="primary" size="md" onClick={() => ask.answer(false)}>
            {said.keepLegs}
          </Button>
        </>
      ) : (
        <Button variant="primary" size="md" onClick={() => ask.answer(false)}>
          {said.goOn(lost.why)}
        </Button>
      )}
    </SteelAskCard>
  );
}

/**
 * The card a held change asks from, at the foot of the step where the change was made, alone: its
 * title and ×, the first line with its sign, what more it says, and its answers.
 */
export function SteelAskCard({
  title,
  part,
  lead,
  lines,
  words,
  footRef,
  onClose,
  children,
}: {
  title: string;
  part: string;
  lead: { readonly glyph: ShellGlyphName; readonly line: string };
  lines: readonly string[];
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-lost"
      data-part={part}
      aria-label={title}
    >
      <div className="hg-panels-head">
        <span className="hg-panels-names">
          <span className="hg-panels-title">{title}</span>
        </span>
        <IconButton label={words.closeCard} variant="ghost" onClick={onClose}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </div>
      <div className="hg-steel-lost-said">
        <p className="hg-steel-lost-hand">
          <ShellGlyph name={lead.glyph} size="sm" tone="current" />
          <span>{lead.line}</span>
        </p>
        {lines.map((line) => (
          <p key={line} className="hg-steel-lost-line">
            {line}
          </p>
        ))}
      </div>
      <div className="hg-panels-foot">
        <span className="hg-panels-acts">{children}</span>
      </div>
    </section>
  );
}
