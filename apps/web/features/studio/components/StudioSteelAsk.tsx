'use client';
import { CABLE_ANCHORS, type ReadyAsk, ROOF_MATERIALS, TAKES_WEIGHTS } from '@heliogrid/domain';
import { Button, IconButton, Input, ShellGlyph, useFormat } from '@heliogrid/ui';
import { type ReactNode, type Ref, useState } from 'react';
import { StudioSteelAskNumber } from './StudioSteelAskNumber';
import {
  type AskFacts,
  Beams,
  Choice,
  ClampRange,
  Layers,
  Purlins,
  person,
  Ribs,
} from './StudioSteelAskParts';

/** The answers a question's sheet writes once, with its own button, not as each number moves. */
const ANSWERED_BY_BUTTON: ReadonlySet<ReadyAsk> = new Set(['beams', 'asbestos', 'like']);

/** The question's own body. */
function Body(
  facts: AskFacts & {
    held: number;
    onHeld: (m: number) => void;
    lab: string;
    onLab: (n: string) => void;
  },
) {
  const { ask, moves, words } = facts;
  const said = words.steel.roofs.sheets;
  const roofs = words.steel.roofs;
  switch (ask.ask) {
    case 'purlins':
    case 'purlin_kind':
      return <Purlins {...facts} />;
    case 'ribs':
    case 'rib_wide':
    case 'sheet_mm':
      return <Ribs {...facts} seams={false} />;
    case 'seams':
      return <Ribs {...facts} seams />;
    case 'rafters':
      return (
        <StudioSteelAskNumber
          name={said.rafters}
          typeIt={words.typeIt(said.rafters)}
          slideIt={words.slideIt(said.rafters)}
          value={ask.floor?.rafters?.every.metres ?? ask.starts.raftersM}
          min={0.3}
          max={1.2}
          step={0.05}
          unit="m"
          digits={2}
          mark={ask.starts.raftersM}
          onSet={(metres) => moves.answer({ rafters: { every: { metres, ...person }, from: 0 } })}
        />
      );
    case 'slab_mm':
    case 'tile_mm':
    case 'coba_mm':
      return <Layers {...facts} />;
    case 'beams':
      return <Beams {...facts} />;
    case 'clamp_range':
      return <ClampRange {...facts} />;
    case 'takes_weights':
      return (
        <>
          <Choice
            values={TAKES_WEIGHTS}
            now={ask.floor?.takesWeights}
            wordOf={said.weights}
            onPick={(takesWeights) => moves.answer({ takesWeights })}
          />
          <p className="hg-steel-ask-quiet">{said.weightsWhy}</p>
        </>
      );
    case 'cable_anchor':
      return (
        <Choice
          values={CABLE_ANCHORS}
          now={ask.floor?.cableAnchor}
          wordOf={said.pull}
          onPick={(cableAnchor) => moves.answer({ cableAnchor })}
        />
      );
    case 'like':
      return (
        <>
          <Choice
            values={ROOF_MATERIALS.filter((material) => material !== 'other')}
            now={undefined}
            wordOf={roofs.material}
            onPick={moves.like}
          />
          <p className="hg-steel-ask-quiet">{said.likeWhy}</p>
        </>
      );
    case 'asbestos':
      return (
        <>
          <Input label={said.lab} value={facts.lab} onChange={facts.onLab} maxLength={40} />
          <p className="hg-steel-ask-quiet">{said.labWhy}</p>
        </>
      );
    case 'tiles_hold':
      return <p className="hg-steel-ask-quiet">{said.tilesHold}</p>;
    case 'solid_board':
      return <p className="hg-steel-ask-quiet">{said.solidBoard}</p>;
    case 'maker_letter':
      return <p className="hg-steel-ask-quiet">{said.makerLetter}</p>;
    case 'maker':
      return null;
  }
}

/**
 * A question of the card (`T-M05-005`, `R02`, `R03`, `R09`, `R12`, `R15`, `R24`): its title, its own
 * numbers or choices, and at its foot *Undo* and *Done*. Each number released is one change, said of
 * every roof of its kind; × means not now. The beams, a lab paper and what a roof is like are said with
 * their own button.
 */
export function StudioSteelAsk({
  ask,
  moves,
  words,
  canUndo,
  onUndo,
  onClose,
  footRef,
}: AskFacts & {
  canUndo: boolean;
  onUndo: () => void;
  onClose: () => void;
  footRef: Ref<HTMLElement> | null;
}) {
  const format = useFormat();
  const said = words.steel.roofs.sheets;
  const [held, setHeld] = useState(ask.floor?.beams?.every.metres ?? ask.starts.beamsM);
  const [lab, setLab] = useState(ask.floor?.labNumber ?? '');
  const purlins = ask.ask === 'purlins' || ask.ask === 'purlin_kind';
  const title = purlins
    ? said.purlinsTitle(
        format.withUnit(ask.floor?.lowBars?.every.metres ?? ask.starts.purlinsM, 'm'),
      )
    : words.steel.roofs.ask(ask.ask);
  let act: ReactNode = (
    <Button variant="primary" size="md" onClick={onClose}>
      {words.steel.done}
    </Button>
  );
  if (ask.ask === 'beams') {
    act = (
      <>
        <Button variant="ghost" size="md" onClick={onClose}>
          {said.beamsUnknown}
        </Button>
        <Button variant="primary" size="md" onClick={() => moves.beams(held)}>
          {said.beamsHere}
        </Button>
      </>
    );
  }
  if (ask.ask === 'asbestos') {
    act = (
      <Button
        variant="primary"
        size="md"
        disabled={lab.trim() === ''}
        onClick={() => moves.labPaper(lab.trim())}
      >
        {words.steel.roofs.labPaper}
      </Button>
    );
  }
  return (
    <section
      ref={footRef}
      className="hg-studio-glass hg-panels-card hg-steel-sheet"
      data-part="steel-ask"
      aria-label={title}
    >
      <div className="hg-panels-page">
        <div className="hg-panels-head">
          <span className="hg-panels-names">
            <span className="hg-panels-title">{title}</span>
          </span>
          <IconButton label={words.closeCard} variant="ghost" onClick={onClose}>
            <ShellGlyph name="close" size="md" />
          </IconButton>
        </div>
        <div className="hg-steel-ask-body">
          <Body {...{ ask, moves, words, held, onHeld: setHeld, lab, onLab: setLab }} />
        </div>
        <div className="hg-panels-foot hg-steel-ask-foot">
          {ANSWERED_BY_BUTTON.has(ask.ask) ? null : (
            <Button
              variant="ghost"
              size="md"
              disabled={!canUndo}
              onClick={onUndo}
              icon={<ShellGlyph name="undo" size="md" tone="current" />}
            >
              {words.undo}
            </Button>
          )}
          <span className="hg-panels-acts">{act}</span>
        </div>
      </div>
    </section>
  );
}
