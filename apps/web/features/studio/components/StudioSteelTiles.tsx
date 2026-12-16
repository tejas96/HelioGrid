'use client';
import type { SteelCardLine, SteelCardView, SteelMoves, SteelTile } from '@heliogrid/data/react';
import type { StudioCanvasWords } from '@heliogrid/i18n';
import { Pressable, useFormat } from '@heliogrid/ui';
import { useRef } from 'react';
import { usePickedInView } from '../hooks/use-picked-in-view';
import { SteelFrameArt, SteelSectionArt, SteelSectionGlyph } from './StudioSteelArt';

interface TileFacts {
  readonly words: StudioCanvasWords['steel'];
  readonly moves: SteelMoves;
  readonly phone: boolean;
  /** The kind of roof the frames stand on: a frame's name follows its material. */
  readonly line: SteelCardLine;
}

const WALK: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/** A weight still worked out: its place stands, quiet, until the number is in. */
const Bone = ({ short = false }: { short?: boolean }) => (
  <span className="hg-panel-bone" data-short={short} />
);

/** A frame's kilos and legs, each a quiet place until it is worked out; a frame with no legs, kilos alone. */
function TileLine({ kg, legs }: { kg: string | null; legs: string | null }) {
  return (
    <span className="hg-steel-tile-line" aria-busy={kg === null}>
      {kg === null ? <Bone /> : <b>{kg}</b>}
      {legs !== null ? <span>{legs}</span> : kg === null ? <Bone short /> : null}
    </span>
  );
}

/** Why a frame stands grey, else the first honest word its roof says of it. */
function TileSays({ tile, words }: { tile: SteelTile; words: TileFacts['words'] }) {
  const [said] = tile.says;
  if (tile.off !== null)
    return <span className="hg-steel-tile-says">{words.roofs.off(tile.off)}</span>;
  if (said === undefined) return null;
  return (
    <span className="hg-steel-tile-says" data-tone="warns">
      {words.roofs.says(said)}
    </span>
  );
}

/**
 * One ready frame: its section and the frame as pictures, its name, its weight and legs, and the first
 * honest word its roof says of it. A frame the roof refuses stands grey with its reason, never picked.
 */
function FrameTile({
  tile,
  facts,
  onKey,
}: {
  tile: SteelTile;
  facts: TileFacts;
  onKey: (key: string) => boolean;
}) {
  const format = useFormat();
  const { words, moves, phone, line } = facts;
  const kg = tile.kg === null ? null : format.withUnit(Math.round(tile.kg), 'kg');
  // A frame lying on its roof stands on the roof's own feet: it has no legs to count.
  const legs = tile.legs === null || tile.legs === 0 ? null : words.legs(tile.legs);
  const name = words.frame(tile.ready, line.material);
  const off = tile.off !== null;
  return (
    <Pressable
      className="hg-steel-tile"
      data-off={off}
      accessibilityRole="radio"
      accessibilityState={{ checked: tile.picked, disabled: off }}
      accessibilityLabel={
        kg === null || tile.legs === null
          ? name
          : words.pickFrame(tile.ready, kg, tile.legs, line.material)
      }
      disabled={off}
      focusGroup={{ tabbable: tile.picked, onKey }}
      onPress={() => moves.pick(line.key, tile.ready)}
    >
      <span className="hg-steel-tile-art">
        {tile.size === null ? null : <SteelSectionArt size={tile.size} />}
        <SteelFrameArt frame={tile.ready} />
      </span>
      <span className="hg-steel-tile-name">
        {phone && tile.size !== null ? <SteelSectionGlyph size={tile.size} /> : null}
        <span>{name}</span>
      </span>
      {off || tile.waits ? null : <TileLine kg={kg} legs={legs} />}
      <TileSays tile={tile} words={words} />
      {tile.lightest ? <span className="hg-steel-tag">{words.lightest}</span> : null}
    </Pressable>
  );
}

/**
 * The ready frames side by side (`A1`): on a phone they slide sideways, the picked one whole in view.
 * The lightest says so on one line once every weight is in.
 */
export function StudioSteelTiles({ card, ...facts }: TileFacts & { card: SteelCardView }) {
  const row = useRef<HTMLDivElement>(null);
  usePickedInView(row, card.tiles.find(({ picked }) => picked)?.ready ?? null);
  const walk = (from: number) => (key: string) => {
    const by = WALK[key];
    if (by === undefined) return false;
    const next = card.tiles[from + by];
    if (next !== undefined && next.off === null) {
      facts.moves.pick(facts.line.key, next.ready);
      row.current?.querySelectorAll<HTMLElement>('[role="radio"]')[from + by]?.focus();
    }
    return true;
  };
  return (
    <div
      ref={row}
      className="hg-steel-tiles"
      role="radiogroup"
      aria-label={facts.words.which}
      data-count={card.tiles.length}
    >
      {card.tiles.map((tile, i) => (
        <FrameTile key={tile.ready} tile={tile} facts={facts} onKey={walk(i)} />
      ))}
    </div>
  );
}
