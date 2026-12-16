'use client';
import type { SteelCardLine, SteelCardView, SteelRoofMoves } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, IconButton, Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import type { Ref } from 'react';
import { SteelFrameArt } from './StudioSteelArt';

/** A line's roof as the card names it: its material's word. */
const roofWord = (line: SteelCardLine, words: StudioCanvasWords) =>
  words.steel.roofs.material(line.material);

/** One kind of roof: its picked frame as a picture, "RCC: C section", and its numbers. */
function Line({
  line,
  roofs,
  words,
}: {
  line: SteelCardLine;
  roofs: SteelRoofMoves;
  words: StudioCanvasWords;
}) {
  const format = useFormat();
  const said = words.steel.roofs;
  const roof = roofWord(line, words);
  const frame =
    line.none !== null
      ? line.none === 'asbestos'
        ? said.noDrill
        : said.noneLine
      : line.picked === null
        ? said.noneLine
        : (line.name ?? words.steel.frame(line.picked, line.material));
  const figures =
    line.kg === null || line.legs === null
      ? said.linePanels(line.panels)
      : said.lineFigures(
          line.panels,
          words.steel.legs(line.legs),
          format.withUnit(Math.round(line.kg), 'kg'),
        );
  return (
    <Pressable
      className="hg-steel-line"
      data-none={line.none !== null}
      accessibilityLabel={said.open(roof)}
      onPress={() => roofs.openLine(line.key)}
    >
      <span className="hg-steel-line-art">
        {line.picked === null || line.none !== null ? null : <SteelFrameArt frame={line.picked} />}
      </span>
      <span className="hg-steel-line-said">
        <b>{said.line(roof, frame)}</b>
        <span>{figures}</span>
      </span>
      <ShellGlyph name="chevron-right" size="md" tone="current" />
    </Pressable>
  );
}

/** The kinds of roof of the design, one a line (`R11`): a press opens that roof's frames only. */
export function StudioSteelLines({
  card,
  roofs,
  words,
}: {
  card: SteelCardView;
  roofs: SteelRoofMoves;
  words: StudioCanvasWords;
}) {
  return (
    <div className="hg-steel-lines">
      {card.lines.map((line) => (
        <Line key={line.key} line={line} roofs={roofs} words={words} />
      ))}
    </div>
  );
}

/**
 * A roof that takes no steel (`R04`, `R07`): why, and one way on — an asbestos sheet's two (*Plan a
 * new metal sheet*, *I have a lab paper*), else *Back to Panels*. Alone it is the whole card; among
 * other roofs it stands in its line's place, and the yes is for the others.
 */
export function StudioSteelNone({
  line,
  roofs,
  words,
  footRef,
  alone,
  onClose,
}: {
  line: SteelCardLine;
  roofs: SteelRoofMoves;
  words: StudioCanvasWords;
  footRef: Ref<HTMLElement> | null;
  alone: boolean;
  /** × on the card alone: not now, nothing saved. */
  onClose: () => void;
}) {
  const said = words.steel.roofs;
  const none = line.none;
  if (none === null) return null;
  const asbestos = none === 'asbestos';
  const acts = asbestos ? (
    <>
      <Button variant="ghost" size="md" onClick={() => roofs.openAsk(line.key, 'asbestos')}>
        {said.labPaper}
      </Button>
      <Button variant="primary" size="md" onClick={() => roofs.newSheet(line.key)}>
        {said.newSheet}
      </Button>
    </>
  ) : (
    <Button variant="primary" size="md" onClick={roofs.toPanels}>
      {said.backToPanels}
    </Button>
  );
  const body = (
    <>
      <p className="hg-steel-none-why" data-warns={asbestos}>
        {asbestos ? <ShellGlyph name="alert-triangle" size="sm" tone="current" /> : null}
        {said.noneWhy(none)}
      </p>
      <div className="hg-steel-none-acts">{acts}</div>
    </>
  );
  if (!alone) {
    return (
      <div className="hg-steel-none">
        <b className="hg-steel-none-title">{said.noneTitle(none)}</b>
        {body}
      </div>
    );
  }
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-none"
      aria-label={said.noneTitle(none)}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{said.noneTitle(none)}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={onClose}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        {body}
      </div>
    </section>
  );
}
