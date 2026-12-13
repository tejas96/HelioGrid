'use client';
import type { PanelsMoves, WayUpShown } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, ShellGlyph } from '@heliogrid/ui';
import type { Ref } from 'react';

/** What the pill says: the roof waits for a tap, the way is looked for, or what it opens. */
function saidOf(
  said: WayUpShown['said'],
  words: StudioCanvasWords['panel'],
  phone: boolean,
): { readonly line: string; readonly look: 'asks' | 'good' | 'warns' } {
  if (said === 'tap') return { line: words.wayUpTap(phone), look: 'asks' };
  if (said === 'looking') return { line: words.wayUpLooking, look: 'asks' };
  return said.shut === 0
    ? { line: words.wayUpReached, look: 'good' }
    : { line: words.wayUpShut(said.shut), look: 'warns' };
}

const GLYPH = { asks: 'person-standing', good: 'check', warns: 'alert-triangle' } as const;

/**
 * Show where people come up (`T-M05-004`, R13): the card steps aside, one tap on the roof sets the
 * place, another moves it, and Done ends it.
 */
export function StudioPanelsWay({
  wayUp,
  moves,
  words,
  phone,
  footRef,
}: {
  wayUp: WayUpShown;
  moves: PanelsMoves;
  words: StudioCanvasWords;
  phone: boolean;
  footRef: Ref<HTMLElement> | null;
}) {
  const { line, look } = saidOf(wayUp.said, words.panel, phone);
  const shown = wayUp.said !== 'tap';
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card"
      data-part="way"
      aria-label={words.panel.wayUpTitle}
    >
      <span className="hg-panels-way-mark" data-look={look}>
        <ShellGlyph name={GLYPH[look]} size="md" tone="current" />
      </span>
      <span className="hg-panels-names" role="status">
        <span>{line}</span>
        {shown ? <span className="hg-panels-line">{words.panel.wayUpMove}</span> : null}
      </span>
      {shown ? (
        <span className="hg-panels-way-done">
          <Button variant="primary" size="md" onClick={moves.close}>
            {words.panel.wayUpDone}
          </Button>
        </span>
      ) : null}
      <IconButton label={words.closeCard} variant="ghost" onClick={moves.close}>
        <ShellGlyph name="close" size="md" />
      </IconButton>
    </section>
  );
}
