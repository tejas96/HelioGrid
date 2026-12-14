'use client';
import type { LiePicture, PanelCardView, PanelsMoves, SideTile } from '@heliogrid/data/react';
import { FIGURE_SLOT } from '@heliogrid/domain';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Pressable, ShellGlyph, useFormat } from '@heliogrid/ui';
import { useRef } from 'react';
import { usePickedInView } from '../hooks/use-picked-in-view';
import { StudioPanelsPlan } from './StudioPanelsPlan';

interface TileFacts {
  readonly card: PanelCardView;
  readonly moves: PanelsMoves;
  readonly words: StudioCanvasWords['panel'];
  readonly phone: boolean;
}

/** From this many kWh a tile has no room for "a year": the card's own figures say it. */
const YEAR_UNDER_KWH = 100_000;

const WALK: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/** One way the rows may lie: its picture, its count and what it makes in a year. */
function LieTile({
  picture,
  facts,
  short,
  onKey,
}: {
  picture: LiePicture;
  facts: TileFacts;
  /** The energy with no "a year". */
  short: boolean;
  onKey: (key: string) => boolean;
}) {
  const { card, moves, words, phone } = facts;
  const format = useFormat();
  const { laid, lie } = picture;
  const [before = '', after = ''] =
    laid === null ? [] : words.countOf(format.number(laid.fits)).split(FIGURE_SLOT);
  return (
    <Pressable
      className="hg-panels-tile"
      accessibilityRole="radio"
      accessibilityState={{ checked: picture.picked }}
      focusGroup={{ tabbable: picture.picked, onKey }}
      onPress={() => moves.pickLie(lie)}
    >
      <StudioPanelsPlan plan={card.plan} panels={laid?.panels ?? []} />
      {picture.best ? <span className="hg-panels-best">{words.mostEnergy}</span> : null}
      <span className="hg-panels-tile-name">{words.lie(lie, card.sunNorth, phone)}</span>
      <span className="hg-panels-tile-line">
        {laid === null ? (
          <>
            <span className="hg-panel-bone" data-short="true" />
            <span className="hg-panel-bone" />
          </>
        ) : (
          <>
            {laid.count === laid.fits ? (
              <b>{words.panels(laid.count)}</b>
            ) : (
              <span>
                {before}
                <b>{format.number(laid.count)}</b>
                {after}
              </span>
            )}
            {laid.kwh === null ? null : <span>{words.energy(format.number(laid.kwh), short)}</span>}
          </>
        )}
      </span>
    </Pressable>
  );
}

/** One side of a sloped roof: a person turns each on or off. */
function SideOfRoof({ side, facts }: { side: SideTile; facts: TileFacts }) {
  const { card, moves, words } = facts;
  const format = useFormat();
  return (
    <Pressable
      className="hg-panels-tile"
      accessibilityRole="checkbox"
      accessibilityState={{ checked: side.on }}
      onPress={() => moves.toggleSide(side.key)}
    >
      <StudioPanelsPlan plan={card.plan} lit={side.faces} panels={side.panels} free={side.free} />
      <span className="hg-panels-tick" data-on={side.on}>
        {side.on ? <ShellGlyph name="check" size="sm" tone="current" /> : null}
      </span>
      <span className="hg-panels-tile-name">{words.side(side.way, side.name)}</span>
      <span className="hg-panels-tile-line">
        <b>{words.sideFits(side.fits)}</b>
        <span>{words.sideSun(Number(format.number(side.sunPercent)))}</span>
      </span>
    </Pressable>
  );
}

/**
 * The card's choice as pictures of the person's own roof (`T-M05-004`, S9 to S13): the four ways a
 * flat roof's rows may lie, or the sides of a sloped one. One side alone needs no picture.
 */
export function StudioPanelsTiles(facts: TileFacts) {
  const { card, moves, words } = facts;
  const row = useRef<HTMLDivElement>(null);
  usePickedInView(row, card.pictures.find(({ picked }) => picked)?.lie ?? null);
  const walk = (from: number) => (key: string) => {
    const by = WALK[key];
    if (by === undefined) return false;
    const next = card.pictures[from + by];
    if (next !== undefined) {
      moves.pickLie(next.lie);
      row.current?.querySelectorAll<HTMLElement>('[role="radio"]')[from + by]?.focus();
    }
    return true;
  };
  const short = facts.phone || card.pictures.some(({ laid }) => (laid?.kwh ?? 0) >= YEAR_UNDER_KWH);
  if (card.pictures.length > 0) {
    return (
      <div
        ref={row}
        className="hg-panels-tiles"
        role="radiogroup"
        aria-label={words.howTheyLie}
        aria-busy={card.status === 'placing'}
      >
        {card.pictures.map((picture, i) => (
          <LieTile
            key={picture.lie}
            picture={picture}
            facts={facts}
            short={short}
            onKey={walk(i)}
          />
        ))}
      </div>
    );
  }
  if (card.sides.length === 0) return null;
  return (
    <fieldset className="hg-panels-tiles" data-count={card.sides.length} aria-label={words.sides}>
      {card.sides.map((side) => (
        <SideOfRoof key={side.key} side={side} facts={facts} />
      ))}
    </fieldset>
  );
}
