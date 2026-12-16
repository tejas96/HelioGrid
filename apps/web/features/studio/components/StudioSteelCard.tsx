'use client';
import type { SteelCardView, SteelMoves, SteelRoofMoves } from '@heliogrid/data/react';
import type { MeasurementSystem, SteelCardNote } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { ReactNode, Ref } from 'react';
import { AsNowTile, CardSaid, ChangeSpan, useChangeYes } from './StudioSteelCardChange';
import { StudioSteelKit } from './StudioSteelKit';
import { StudioSteelLines, StudioSteelNone } from './StudioSteelLines';
import { StudioSteelTiles } from './StudioSteelTiles';
import { StudioSteelTurn, turnReady } from './StudioSteelTurn';
import { yesWord } from './steel-yes-word';

interface CardFacts {
  readonly card: SteelCardView;
  readonly moves: SteelMoves;
  readonly roofs: SteelRoofMoves;
  readonly words: StudioCanvasWords;
  readonly phone: boolean;
  readonly units: MeasurementSystem;
}

/** A note's line, its figures in the reader's own format: a block's kilos, a cyclone note's wind. */
export function useNoteLine(words: StudioCanvasWords['steel']) {
  const format = useFormat();
  return (note: SteelCardNote) =>
    words.noteLine(
      note,
      note.kind === 'blocks'
        ? format.withUnit(note.kg, 'kg')
        : note.kind === 'cyclones' && note.why.kind === 'wind'
          ? format.withUnit(note.why.kmh, 'km/h')
          : '',
    );
}

/** The question that comes first (`R02`, `R03`, `R05`, `R06`, `R12`): a press opens its sheet. */
function AskRow({ card, roofs, words }: Pick<CardFacts, 'card' | 'roofs' | 'words'>) {
  const format = useFormat();
  const first = card.first;
  if (first === null) return null;
  const said = words.steel.roofs;
  const start = first.start === null ? null : format.withUnit(first.start.toFixed(2), 'm');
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
    <Pressable className="hg-steel-notes-row" data-asks={first.waits} onPress={open}>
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

/** The most serious note, and how many more wait behind it; a press opens them all (`M22`). */
function NotesRow({ card, moves, words }: Pick<CardFacts, 'card' | 'moves' | 'words'>) {
  const lineOf = useNoteLine(words.steel);
  const [first, ...rest] = card.notes;
  if (first === undefined) return null;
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

/** The yes at the card's foot, with where its sizes come from beside it. */
export function CardFoot({
  card,
  moves,
  words,
  phone,
  lead = null,
}: Omit<CardFacts, 'units'> & {
  /** Over steel that stands (`M18`): what keeps or drops it, in the source line's place. */
  lead?: ReactNode;
}) {
  const turn = card.yes?.kind === 'turn';
  const change = useChangeYes(card.change, words.steel);
  return (
    <div className="hg-panels-foot hg-steel-foot">
      {lead ?? <SourceLine card={card} words={words} phone={phone} />}
      <span className="hg-panels-acts">
        <Button
          variant="primary"
          size="md"
          disabled={!card.ready || (turn && !turnReady(card))}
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
function CardBody({ card, moves, roofs, words, phone }: CardFacts) {
  const { open, change } = card;
  if (open === null) return <StudioSteelLines card={card} roofs={roofs} words={words} />;
  if (open.none !== null) {
    return (
      <StudioSteelNone
        line={open}
        roofs={roofs}
        words={words}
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
      first={
        change === null ? null : (
          <AsNowTile change={change} words={words.steel} onKeep={moves.closeCard} />
        )
      }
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
  change?: ReactNode;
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
        <StudioSteelTurn card={card} moves={moves} words={words.steel} />
        <CardSaid card={card} moves={moves} words={words.steel} />
        <div className="hg-steel-card-rows">
          <AskRow card={card} roofs={roofs} words={words} />
          <NotesRow card={card} moves={moves} words={words} />
        </div>
        <CardFoot {...facts} lead={changing === null ? null : change} />
      </div>
    </section>
  );
}
