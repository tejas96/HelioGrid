'use client';
import type {
  SteelCardView,
  SteelKitView,
  SteelMoves,
  SteelRoofMoves,
} from '@heliogrid/data/react';
import { CABLE_ANCHORS, TAKES_WEIGHTS } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Button, Chip, IconButton, ShellGlyph, Switch } from '@heliogrid/ui';
import type { Ref } from 'react';
import { CardSaid } from './StudioSteelCardChange';
import { yesWord } from './steel-yes-word';

interface KitFacts {
  readonly card: SteelCardView;
  readonly kit: SteelKitView;
  readonly moves: SteelMoves;
  readonly roofs: SteelRoofMoves;
  readonly words: StudioCanvasWords;
  readonly footRef: Ref<HTMLElement> | null;
}

/** One question's chips on the card, no answer picked at the start (`R24`). */
function Chips<Value extends string>({
  label,
  values,
  now,
  wordOf,
  onPick,
}: {
  label: string;
  values: readonly Value[];
  now: Value | undefined;
  wordOf: (value: Value) => string;
  onPick: (value: Value) => void;
}) {
  return (
    <fieldset className="hg-steel-kit-ask">
      <legend>{label}</legend>
      <div className="hg-steel-ask-chips">
        {values.map((value) => (
          <Chip key={value} active={value === now} onClick={() => onPick(value)}>
            {wordOf(value)}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The maker the company typed for this system; while the company's frames are read it says so, and
 * where they could not be read it asks again: only once they are in does a missing maker say "add one".
 */
function MakerRow({ kit, roofs, words }: Pick<KitFacts, 'kit' | 'roofs' | 'words'>) {
  const maker = words.steel.roofs.sheets.maker;
  const makers = words.steel.card.makers;
  const cable = kit.ready === 'cable';
  const none = cable ? maker.noneCable : maker.noneKit;
  const said =
    kit.read === 'loading' ? makers.reading : kit.read === 'failed' ? makers.failed : none;
  return (
    <div
      className="hg-steel-ask-row"
      aria-busy={kit.read === 'loading'}
      role={kit.read === 'failed' ? 'alert' : undefined}
    >
      <ShellGlyph name={cable ? 'lines' : 'package'} size="md" tone="current" />
      <span className="hg-steel-more-said">
        <b>{kit.maker ?? said}</b>
        {kit.maker === null ? null : <span>{maker.typed(kit.maker)}</span>}
      </span>
      {kit.maker === null && kit.read === 'failed' ? (
        <Button variant="ghost" size="sm" onClick={roofs.makersAgain}>
          {words.steel.retry}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * A maker's system picked on the card (`T-M05-005`, `R16`, `R17`, `R24`): a cable frame asks where its
 * cables pull and whether the roof carries weights, with no answer picked at the start; an in-roof kit
 * says the panels are the roof, and who makes the roof good round them. Only makers the company typed
 * are offered, with *Add a maker*; *Other frames* goes back to the frames.
 */
export function StudioSteelKit({ card, kit, moves, roofs, words, footRef }: KitFacts) {
  const said = words.steel.roofs;
  const sheets = said.sheets;
  const maker = sheets.maker;
  const cable = kit.ready === 'cable';
  const title = cable ? maker.cableTitle : maker.kitTitle;
  const other = card.tiles.find(
    (tile) => tile.kind === 'ready' && tile.ready !== kit.ready && tile.off === null,
  );
  const tile = card.tiles.find((each) => each.kind === 'ready' && each.ready === kit.ready);
  const says = tile?.kind === 'ready' ? tile.says : [];
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-kit"
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
            {cable ? <span className="hg-panels-line">{maker.cableFrom}</span> : null}
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={moves.closeCard}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <div className="hg-steel-ask-body">
          <MakerRow kit={kit} roofs={roofs} words={words} />
          <Button variant="ghost" size="md" onClick={() => roofs.openMaker(kit.ready)}>
            {maker.title}
          </Button>
          {cable && kit.maker !== null ? (
            <>
              <Chips
                label={said.ask('cable_anchor')}
                values={CABLE_ANCHORS}
                now={kit.floor?.cableAnchor}
                wordOf={sheets.pull}
                onPick={(cableAnchor) => roofs.sayOn(kit.line, { cableAnchor })}
              />
              <Chips
                label={said.ask('takes_weights')}
                values={TAKES_WEIGHTS}
                now={kit.floor?.takesWeights}
                wordOf={sheets.weights}
                onPick={(takesWeights) => roofs.sayOn(kit.line, { takesWeights })}
              />
            </>
          ) : null}
          {!cable ? (
            <Switch
              label={sheets.floor.ourScope}
              description={maker.kitScope}
              checked={kit.floor?.coverScope === 'ours'}
              onChange={(on) => roofs.sayOn(kit.line, { coverScope: on ? 'ours' : null })}
            />
          ) : null}
          {says.map((word) => (
            <p key={word} className="hg-steel-ask-quiet">
              {said.says(word)}
            </p>
          ))}
          <CardSaid card={card} moves={moves} roofs={roofs} words={words.steel} />
        </div>
        <div className="hg-panels-foot hg-steel-ask-foot">
          {other === undefined ? null : (
            <Button variant="ghost" size="md" onClick={() => moves.pick(kit.line, other.ready)}>
              {maker.otherFrames}
            </Button>
          )}
          <span className="hg-panels-acts">
            <Button
              variant="primary"
              size="md"
              disabled={!card.ready && !card.busy}
              loading={card.busy}
              onClick={moves.use}
            >
              {yesWord(card.yes, words)}
            </Button>
          </span>
        </div>
      </div>
    </section>
  );
}
