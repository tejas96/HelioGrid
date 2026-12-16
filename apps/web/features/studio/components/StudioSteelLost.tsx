'use client';
import type { SteelLostAsk } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph } from '@heliogrid/ui';
import type { Ref } from 'react';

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
  const title = said.askTitle(lost, structure);
  const [hand, ...lines] = said.askLines(lost, structure);
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-lost"
      data-part="steel-lost"
      aria-label={title}
    >
      <div className="hg-panels-head">
        <span className="hg-panels-names">
          <span className="hg-panels-title">{title}</span>
        </span>
        <IconButton label={words.closeCard} variant="ghost" onClick={ask.back}>
          <ShellGlyph name="close" size="md" />
        </IconButton>
      </div>
      <div className="hg-steel-lost-said">
        <p className="hg-steel-lost-hand">
          <ShellGlyph name="alert-triangle" size="sm" tone="current" />
          <span>{hand}</span>
        </p>
        {lines.map((line) => (
          <p key={line} className="hg-steel-lost-line">
            {line}
          </p>
        ))}
      </div>
      <div className="hg-panels-foot">
        <span className="hg-panels-acts">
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
        </span>
      </div>
    </section>
  );
}
