'use client';
import type { SteelCardView, SteelMoves, SteelRoofMoves } from '@heliogrid/data/react';
import type { MeasurementSystem } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import { type ReactNode, type Ref, useEffect, useState } from 'react';
import { CardSaid, ChangeSpan, useChangeLeads, useChangeYes } from './StudioSteelCardChange';
import { StudioSteelKit } from './StudioSteelKit';
import { StudioSteelLines, StudioSteelNone } from './StudioSteelLines';
import { Working } from './StudioSteelTile';
import { StudioSteelTiles } from './StudioSteelTiles';
import { StudioSteelTurn } from './StudioSteelTurn';
import { useNoteLine } from './steel-note-line';
import { yesWord } from './steel-yes-word';

interface CardFacts {
  readonly card: SteelCardView;
  readonly moves: SteelMoves;
  readonly roofs: SteelRoofMoves;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  readonly units: MeasurementSystem;
}

/** The question that comes first (`R02`, `R03`, `R05`, `R06`, `R12`): a press opens its sheet. */
function AskRow({
  card,
  roofs,
  words,
  units,
}: Pick<CardFacts, 'card' | 'roofs' | 'words' | 'units'>) {
  const format = useFormat();
  const first = card.first;
  if (first === null) return null;
  const said = words.steel.roofs;
  const start = first.start === null ? null : format.steelLength(first.start, units);
  const blocks = card.lines.find((line) => line.key === first.line)?.blocked ?? false;
  const title =
    first.ask === 'purlins' && start !== null && !first.waits
      ? said.purlinsTaken(start)
      : said.ask(first.ask);
  const picked = card.lines.find((line) => line.key === first.line)?.picked;
  const open = () => {
    if (first.ask === 'maker') roofs.openMaker(picked === 'in_roof' ? 'in_roof' : 'cable');
    else roofs.openAsk(first.line, first.ask);
  };
  return (
    <Pressable className="hg-steel-notes-row hg-steel-asks" onPress={open}>
      <ShellGlyph name="alert-triangle" size="md" tone="current" />
      <span className="hg-steel-notes-said">
        <b>{title}</b>
        <span>
          {said.askSaid({
            waits: first.waits,
            blocks,
            start: first.ask === 'purlins' ? null : start,
          })}
        </span>
      </span>
      <ShellGlyph name="chevron-right" size="md" tone="current" />
    </Pressable>
  );
}

/**
 * The most serious note, and how many more wait behind it; a press opens them all (`M22`). While the
 * steel they speak of is worked out again the row keeps its place, quiet, where it stood a moment ago.
 */
function NotesRow({
  card,
  moves,
  words,
  units,
}: Pick<CardFacts, 'card' | 'moves' | 'words' | 'units'>) {
  const lineOf = useNoteLine(words.steel, units);
  const [first, ...rest] = card.notes;
  // Whether the row stood a moment ago: a steel worked out again keeps it, one with no notes leaves it.
  const [stood, setStood] = useState(false);
  const shown = first !== undefined;
  useEffect(() => {
    if (shown) setStood(true);
    else if (!card.notesComing) setStood(false);
  }, [shown, card.notesComing]);
  if (first === undefined) {
    return card.notesComing && stood ? (
      <span className="hg-steel-notes-row" aria-busy="true">
        <Working />
        <span className="hg-steel-notes-said">
          <span className="hg-panel-bone" />
        </span>
      </span>
    ) : null;
  }
  return (
    <Pressable className="hg-steel-notes-row" onPress={moves.openNotes}>
      <ShellGlyph name="info" size="md" tone="current" />
      <span className="hg-steel-notes-said">
        <b>{lineOf(first)}</b>
        {rest.length > 0 ? <span>{words.steel.notesMore(rest.length)}</span> : null}
      </span>
      <ShellGlyph name="chevron-right" size="md" tone="current" />
    </Pressable>
  );
}

/** Where the start sizes come from, and the code's wind where the place's weather knows it. */
function SourceLine({ card, words, phone }: Pick<CardFacts, 'card' | 'words' | 'phone'>) {
  const format = useFormat();
  if (card.yes?.kind === 'turn') {
    return <span className="hg-steel-source">{words.steel.roofs.turnNone}</span>;
  }
  const wind =
    card.windKmh === null
      ? null
      : card.windKmh.map((kmh) => format.withUnit(kmh, 'km/h')).join(', ');
  // A phone says the code by its first word (MNRE), the laptop by its whole name.
  const code =
    card.code === null ? null : phone ? (card.code.split(' ')[0] ?? card.code) : card.code;
  return <span className="hg-steel-source">{words.steel.sizes(code, wind, phone)}</span>;
}

/**
 * What leads the foot, beside the yes: where the sizes come from, or *Keep the rows I changed*; once the
 * steel the yes saves has been worked out longer than a moment, "Making the steel…" in that same place,
 * so nothing moves.
 */
function FootLead({
  lead,
  making,
  words,
}: {
  lead: ReactNode;
  making: boolean;
  words: StudioCanvasWords;
}) {
  return (
    <span className="hg-steel-foot-lead" data-making={making}>
      {lead}
      {making ? (
        <span className="hg-steel-making" role="status">
          <span className="hg-steel-spin" aria-hidden="true" />
          {words.steel.making}
        </span>
      ) : null}
    </span>
  );
}

/** On steel that stands (`M18`): keep the rows changed by hand, and *No steel*. */
export interface ChangeActs {
  readonly keep: ReactNode;
  readonly drop: ReactNode;
}

/** The yes at the card's foot, with where its sizes come from beside it. */
export function CardFoot({
  card,
  moves,
  words,
  phone,
  change: hand = null,
}: Omit<CardFacts, 'units'> & {
  /**
   * Over steel that stands (`M18`): *Keep the rows I changed* in the source line's place on a laptop
   * (a phone has it over the foot), and *No steel* beside the yes.
   */
  change?: ChangeActs | null;
}) {
  const turn = card.yes?.kind === 'turn';
  const change = useChangeYes(card.change, words.steel);
  const lead =
    hand === null ? (
      <SourceLine card={card} words={words} phone={phone} />
    ) : phone ? null : (
      hand.keep
    );
  return (
    <div className="hg-panels-foot hg-steel-foot">
      <FootLead lead={lead} making={card.making} words={words} />
      <span className="hg-panels-acts">
        {hand?.drop}
        {/* While the steel it saves is worked out, the yes holds a quiet ring in place of its words: it
            never says legs of a steel not made yet, and a press sends nothing. */}
        <Button
          variant="primary"
          size="md"
          disabled={!card.ready && !card.busy}
          loading={card.busy}
          onClick={turn ? moves.turnRows : moves.use}
        >
          {turn ? yesWord(card.yes, words) : (change ?? yesWord(card.yes, words))}
        </Button>
      </span>
    </div>
  );
}

/**
 * The card's middle: the lines, one a kind of roof; a roof that takes no steel; or the open line's
 * frames, after the steel *As now* on the card that changes it (`M18`).
 */
function CardBody({ card, moves, roofs, words, phone, units }: CardFacts) {
  const { open, change } = card;
  const leads = useChangeLeads(change, words.steel, moves, units);
  if (open === null) return <StudioSteelLines card={card} roofs={roofs} words={words} />;
  if (open.none !== null) {
    return (
      <StudioSteelNone
        line={open}
        roofs={roofs}
        words={words}
        units={units}
        footRef={null}
        alone={false}
        onClose={moves.closeCard}
      />
    );
  }
  return (
    <StudioSteelTiles
      card={card}
      line={open}
      words={words.steel}
      moves={moves}
      phone={phone}
      leads={leads}
    />
  );
}

/**
 * Steel for these panels (`T-M05-005`, `A1`, `E15`, `R01`–`R24`): every roof's ready frames as pictures
 * with their weight and legs, a kind of roof a line where the design has several (`R11`), the question
 * that comes first, the most serious note, where the sizes come from, and one yes. A roof that takes no
 * steel says why with one way on. The picks stand under the panels in blue glass; nothing is saved
 * before the yes.
 */
export function StudioSteelCard({
  footRef,
  change = null,
  ...facts
}: CardFacts & {
  footRef: Ref<HTMLElement> | null;
  /** On steel that stands (`M18`): keep the rows changed by hand, or *No steel*. */
  change?: ChangeActs | null;
}) {
  const { card, moves, roofs, words, units } = facts;
  const { open, change: changing } = card;
  const many = card.lines.length > 1;
  if (!many && open?.none != null) {
    return (
      <StudioSteelNone
        line={open}
        roofs={roofs}
        words={words}
        units={units}
        footRef={footRef}
        alone
        onClose={moves.closeCard}
      />
    );
  }
  if (card.kit !== null) return <StudioSteelKit {...facts} kit={card.kit} footRef={footRef} />;
  const title =
    changing === null ? words.steel.cardTitle(card.panels) : words.steel.card.change.title;
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-card"
      data-part="steel"
      data-change={changing !== null}
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          {many && open !== null ? (
            <IconButton
              label={words.steel.roofs.backToLines}
              variant="ghost"
              onClick={() => roofs.openLine(null)}
            >
              <ShellGlyph name="chevron-left" size="md" />
            </IconButton>
          ) : null}
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={moves.closeCard}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <CardBody {...facts} />
        {changing === null ? null : (
          <ChangeSpan change={changing} moves={moves} words={words} units={units} />
        )}
        {/* A phone keeps *Keep the rows I changed* over the foot, in the part that scrolls. */}
        {changing !== null && facts.phone ? change?.keep : null}
        <StudioSteelTurn card={card} moves={moves} words={words.steel} />
        <div className="hg-steel-card-rows">
          <CardSaid card={card} moves={moves} roofs={roofs} words={words.steel} />
          <AskRow card={card} roofs={roofs} words={words} units={units} />
          <NotesRow card={card} moves={moves} words={words} units={units} />
        </div>
        <CardFoot {...facts} change={changing === null ? null : change} />
      </div>
    </section>
  );
}
